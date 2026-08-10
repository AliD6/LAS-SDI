from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.db import transaction
from django.shortcuts import get_object_or_404
import datetime
from drf_spectacular.utils import extend_schema, OpenApiParameter, OpenApiExample

from .models import Parcel, Right, AdministrativeSource, User, Valuation
from .serializers import (
    RegisterParcelSerializer,
    ParcelSerializer, # Existing basic ParcelSerializer
    TransferOwnershipSerializer,
    GeometryInputSerializer, # New input serializer
    ChangeLandUseSerializer,
    ParcelDetailSerializer, # New output serializer
    RightSerializer, # Existing basic RightSerializer
    UserListSerializer,
)


class RegisterParcelAPIView(APIView):
    """
    API برای ثبت یک قطعه زمین جدید.
    در این مرحله فقط خود قطعه بدون اطلاعات مالکیت ثبت می‌شود.
    """
    @extend_schema(
        request=RegisterParcelSerializer,
        responses={
            201: {"description": "Parcel registered successfully.", "example": {"message": "...", "parcel": {}}},
            400: {"description": "Invalid input data."}
        }
    )
    def post(self, request, *args, **kwargs):
        serializer = RegisterParcelSerializer(data=request.data)
        if serializer.is_valid():
            data = serializer.validated_data
            try:
                with transaction.atomic():
                    # 1. ایجاد قطعه
                    parcel = Parcel.objects.create(
                        geom=data['geom'],
                        land_use=data.get('land_use'),
                        zone_id=data.get('zone_id')
                    )

                    return Response(
                        {
                            "message": "Parcel registered successfully.",
                            "parcel": ParcelSerializer(parcel).data
                        },
                        status=status.HTTP_201_CREATED
                    )
            except Exception as e:
                return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class TransferOwnershipAPIView(APIView):
    """
    API برای انتقال مالکیت یک قطعه از یک کاربر به کاربر دیگر.
    این فرآیند شبیه به "انتقال مالکیت" در سناریوی پروژه است.
    """
    @extend_schema(
        request=TransferOwnershipSerializer,
        responses={
            200: {"description": "Ownership transferred successfully.", "example": {"message": "...", "right": {}}},
            400: {"description": "Invalid input or multiple active rights found."},
            404: {"description": "Parcel or current right not found."}
        }
    )
    def post(self, request, parcel_id, *args, **kwargs):
        serializer = TransferOwnershipSerializer(data=request.data)
        if serializer.is_valid():
            data = serializer.validated_data
            parcel = get_object_or_404(Parcel, pk=parcel_id)
            
            try:
                with transaction.atomic():
                    administrative_source_type = 'سند رسمی تک‌برگ'
                    current_right = Right.objects.filter(parcel=parcel, right_type=Right.RightType.OWNERSHIP, is_active=True).first()
                    if not current_right:
                        intersecting_valuation = Valuation.objects.filter(geom__intersects=parcel.geom).first()
                        if intersecting_valuation:
                            parcel.zone = intersecting_valuation
                            parcel.save()

                    new_owner = User.objects.get(national_code=data['new_user_national_code'])

                    new_right = Right.objects.create(
                        user=new_owner,
                        parcel=parcel,
                        right_type=Right.RightType.OWNERSHIP,
                        registration_date=data.get('registration_date', datetime.date.today()),
                        is_active=False
                    )

                    AdministrativeSource.objects.create(
                        type=administrative_source_type,
                        status='در انتظار بررسی',
                        document_ref=data.get('document_ref'),
                        right=new_right
                    )
                    return Response(
                        {"message": "Ownership transferred successfully.", "right": RightSerializer(new_right).data},
                        status=status.HTTP_200_OK
                    )
            except Right.DoesNotExist:
                return Response({"error": "No ownership right found for this parcel."}, status=status.HTTP_404_NOT_FOUND)
            except Right.MultipleObjectsReturned:
                return Response({"error": "Multiple active ownership rights found for this parcel. Please resolve manually."}, status=status.HTTP_409_CONFLICT)
            except Exception as e:
                return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class RequestChangeLandUseAPIView(APIView):
    """
    API برای ثبت درخواست تغییر کاربری یک قطعه.
    این درخواست در فیلد `requested_land_use` ذخیره می‌شود.
    """
    @extend_schema(
        request=ChangeLandUseSerializer,
        responses={
            200: {"description": "Land use change requested successfully.", "example": {"message": "...", "parcel": {}}},
            400: {"description": "Invalid input data."}
        }
    )
    def post(self, request, parcel_id, *args, **kwargs):
        serializer = ChangeLandUseSerializer(data=request.data)
        if serializer.is_valid():
            parcel = get_object_or_404(Parcel, pk=parcel_id)
            if parcel.land_use == serializer.validated_data['new_land_use']:
                return Response({"message": "Requested LandUse is same!"}, status=status.HTTP_400_BAD_REQUEST)
            parcel.requested_land_use = serializer.validated_data['new_land_use']
            parcel.save()
            return Response({"message": "Land use change requested successfully.", "parcel": ParcelSerializer(parcel).data}, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ApproveChangeLandUseAPIView(APIView):
    """
    API برای تایید درخواست تغییر کاربری.
    مقدار `requested_land_use` را به `land_use` منتقل می‌کند.
    """
    @extend_schema(
        request=None,
        responses={
            200: {"description": "Land use change approved successfully.", "example": {"message": "...", "parcel": {}}},
            400: {"description": "No pending land use change request for this parcel."}
        }
    )
    def post(self, request, parcel_id, *args, **kwargs):
        parcel = get_object_or_404(Parcel, pk=parcel_id)

        if not parcel.requested_land_use:
            return Response({"error": "No pending land use change request for this parcel."}, status=status.HTTP_400_BAD_REQUEST)
        
        approve = request.data.get("approve", False)
        if approve:
            parcel.land_use = parcel.requested_land_use
        parcel.requested_land_use = None
        parcel.save()

        return Response({"message": "Land use change approved successfully.", "parcel": ParcelSerializer(parcel).data}, status=status.HTTP_200_OK)


class FormalizeRightAPIView(APIView):
    """
    API برای رسمی‌سازی یک حق (مثلا برای قطعه‌ای که سند رسمی نداشته).
    این فرآیند شبیه به "رسمی‌سازی حق" در سناریوی پروژه است.
    """
    @extend_schema(
        request=None,
        responses={
            200: {"description": "Right formalized successfully.", "example": {"message": "...", "right": {}}},
            404: {"description": "Right not found."}
        }
    )
    def post(self, request, right_id, *args, **kwargs):
        right = get_object_or_404(Right, pk=right_id)
        
        # ایجاد یک منبع اداری جدید برای رسمی‌سازی و اتصال آن به حق
        AdministrativeSource.objects.create(
            type='Right Formalization',
            status='Completed',
            right=right
        )
        return Response({"message": "Right formalized successfully.", "right": RightSerializer(right).data}, status=status.HTTP_200_OK)



class ApproveTransferAPIView(APIView):
    """
    API برای تایید یا رد درخواست انتقال مالکیت برای یک قطعه زمین.
    این API با دریافت `parcel_id`، حق مالکیت جدید (is_active=False) را فعال
    و حق مالکیت قبلی (is_active=True) را غیرفعال می‌کند.
    """
    @extend_schema(
        summary="تایید یا رد انتقال مالکیت برای یک قطعه",
        description="""
            این API برای نهایی کردن فرآیند انتقال مالکیت یک قطعه زمین استفاده می‌شود.
            با ارسال `parcel_id` در URL و یک بدنه درخواست حاوی فیلد `approve`، می‌توان درخواست انتقال مالکیت در حال انتظار (pending) را تایید یا رد کرد.

            **در صورت تایید (`approve: true`):**
            1.  حق مالکیت جدید (که `is_active=False` بود) فعال می‌شود (`is_active=True`).
            2.  وضعیت منبع اداری (`AdministrativeSource`) مرتبط با آن به 'ثبت نهایی' تغییر می‌کند.
            3.  حق مالکیت فعال قبلی برای همان قطعه، غیرفعال می‌شود (`is_active=False`).

            **در صورت رد (`approve: false`):**
            1.  وضعیت منبع اداری مرتبط با حق مالکیت درخواستی به 'رد شده' تغییر می‌کند.
            2.  هیچ تغییری در وضعیت حقوق مالکیت (فعال یا غیرفعال) ایجاد نمی‌شود.
        """,
        tags=['parcels', 'rights'],
        parameters=[
            OpenApiParameter(name='parcel_id', location=OpenApiParameter.PATH, description='شناسه قطعه زمین', required=True, type=int)
        ],
        request={
            "application/json": {
                "type": "object",
                "properties": {
                    "approve": {"type": "boolean", "description": "True برای تایید، False برای رد درخواست"}
                },
                "examples": {
                    "Approve Request": {
                        "summary": "نمونه درخواست تایید",
                        "value": {"approve": True}
                    },
                    "Reject Request": {
                        "summary": "نمونه درخواست رد",
                        "value": {"approve": False}
                    }
                }
            }
        },
        responses={
            200: OpenApiExample(
                'پاسخ موفقیت‌آمیز',
                description='عملیات تایید یا رد با موفقیت انجام شد و حق مالکیت درخواستی بازگردانده می‌شود.',
                value={"message": "Ownership transfer approved successfully.", "right": {"id": 2, "user": 2, "parcel": 1, "right_type": "ownership", "registration_date": "2023-10-27", "is_active": True, "expire_date": None}},
                response_only=True,
            ),
            400: {"description": "ورودی نامعتبر است (مثلا فیلد approve ارسال نشده)."},
            404: {"description": "قطعه زمین یا درخواست انتقال مالکیت در حال انتظار برای آن یافت نشد."},
            409: {"description": "تداخل داده‌ای: بیش از یک درخواست انتقال مالکیت در حال انتظار برای این قطعه وجود دارد."}
        }
    )
    def post(self, request, parcel_id, *args, **kwargs):
        parcel = get_object_or_404(Parcel, pk=parcel_id)

        pending_right = get_object_or_404(Right,
            parcel=parcel,
            right_type=Right.RightType.OWNERSHIP,
            is_active=False,
            administrativesource__status='در انتظار بررسی'
        )

        approve = request.data.get("approve", False)
        
        try:
            admin_source = AdministrativeSource.objects.get(right=pending_right) 

            if approve:
                pending_right.is_active = True
                pending_right.save()

                admin_source.status = 'ثبت نهایی'
                admin_source.save()

                previous_active_right = Right.objects.filter(
                    parcel=parcel,
                    right_type=Right.RightType.OWNERSHIP,
                    is_active=True
                ).exclude(pk=pending_right.pk).first()
                
                if previous_active_right:
                    previous_active_right.is_active=False
                    previous_active_right.save()


                message = "Ownership transfer approved successfully."
            else:
                admin_source.status = 'رد شده'
                admin_source.save()
                message = "Ownership transfer request rejected."

            return Response({"message": message, "right": RightSerializer(pending_right).data}, status=status.HTTP_200_OK)

        except AdministrativeSource.DoesNotExist:
            return Response({"error": "Administrative source for the pending right not found."}, status=status.HTTP_404_NOT_FOUND)
        except Right.MultipleObjectsReturned:
             return Response({"error": "Conflict: Multiple active ownership rights found for the parcel. Please resolve manually."}, status=status.HTTP_409_CONFLICT)
        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class GetParcelByGeometryAPIView(APIView):
    """
    API برای یافتن یک قطعه زمین بر اساس هندسه ورودی و بازگرداندن اطلاعات کامل آن.
    این API هندسه را از کاربر دریافت می‌کند، اولین قطعه زمین متقاطع را پیدا می‌کند
    و سپس تمام اطلاعات مرتبط با آن قطعه (شامل حقوق، منابع اداری، کاربران و منطقه ارزیابی)
    را به صورت جوین شده (nested) برمی‌گرداند.
    """
    @extend_schema(
        summary="Find Parcel by Geometry",
        tags=['parcels'],
        request=GeometryInputSerializer,
        responses={
            200: ParcelDetailSerializer,
            400: {"description": "Invalid geometry data."},
            404: {"description": "No intersecting parcel found."}
        }
    )
    def post(self, request, *args, **kwargs):
        input_serializer = GeometryInputSerializer(data=request.data)
        if not input_serializer.is_valid():
            return Response(input_serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        input_geom = input_serializer.validated_data['geom']

        try:
            intersecting_parcel = Parcel.objects.filter(geom__intersects=input_geom).first()

            if not intersecting_parcel:
                return Response({"message": "No intersecting parcel found."}, status=status.HTTP_404_NOT_FOUND)

            parcel_with_details = Parcel.objects.select_related('zone').prefetch_related(
                'right_set__user',
                'right_set__administrativesource_set'
            ).get(pk=intersecting_parcel.pk)

            output_serializer = ParcelDetailSerializer(parcel_with_details)
            return Response(output_serializer.data, status=status.HTTP_200_OK)

        except Exception as e:
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class UserListAPIView(APIView):
    """
    API برای دریافت لیست کاربران.
    قابلیت فیلتر بر اساس ابتدای کد ملی را دارد.
    """
    @extend_schema(
        summary="دریافت لیست کاربران با قابلیت فیلتر",
        description="""
این API لیستی از کاربران سیستم را برمی‌گرداند.
می‌توان با استفاده از پارامتر `national_code` در کوئری، کاربران را بر اساس ابتدای کد ملی فیلتر کرد.
در صورتی که پارامتری ارسال نشود، لیست تمام کاربران بازگردانده می‌شود.
        """,
        tags=['users'],
        parameters=[
            OpenApiParameter(
                name='national_code',
                type=str,
                location=OpenApiParameter.QUERY,
                description='ابتدای کد ملی برای جستجو در بین کاربران.',
                required=False
            ),
        ],
        responses={
            200: UserListSerializer(many=True),
        },
        examples=[
            OpenApiExample(
                'نمونه پاسخ موفق',
                summary='لیست کاربران فیلتر شده',
                description='یک مثال از خروجی API در صورت موفقیت‌آمیز بودن درخواست.',
                value=[
                    {
                        "id": 1,
                        "first_name": "علی",
                        "last_name": "علوی",
                        "national_code": "1234567890",
                        "is_legal": False
                    }
                ]
            ),
        ]
    )
    def get(self, request, *args, **kwargs):
        queryset = User.objects.all()
        national_code_param = request.query_params.get('national_code', None)

        if national_code_param:
            queryset = queryset.filter(national_code__startswith=national_code_param)

        serializer = UserListSerializer(queryset, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)