from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.db import transaction
from django.shortcuts import get_object_or_404
import datetime

from .models import Parcel, Right, AdministrativeSource, User, Valuation
from .serializers import (
    RegisterParcelSerializer,
    TransferOwnershipSerializer,
    ChangeLandUseSerializer,
    ParcelSerializer,
    RightSerializer
)


class RegisterParcelAPIView(APIView):
    """
    API برای ثبت یک قطعه زمین جدید به همراه حق مالکیت اولیه.
    این فرآیند شبیه به "ثبت قطعه جدید" در سناریوی پروژه است.
    """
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

                    # 2. ایجاد حق مالکیت برای کاربر
                    right = Right.objects.create(
                        user_id=data['user_id'],
                        parcel=parcel,
                        right_type=data['right_type'],
                        registration_date=data.get('registration_date', datetime.date.today()),
                        is_active=True
                    )

                    # 3. ایجاد منبع اداری برای ثبت اولیه و اتصال آن به حق ایجاد شده
                    AdministrativeSource.objects.create(
                        type='Initial Registration',
                        status='Completed',
                        document_ref=data.get('document_ref'),
                        right=right
                    )

                    return Response(
                        {
                            "message": "Parcel and initial right registered successfully.",
                            "parcel": ParcelSerializer(parcel).data,
                            "right": RightSerializer(right).data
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
    def post(self, request, parcel_id, *args, **kwargs):
        serializer = TransferOwnershipSerializer(data=request.data)
        if serializer.is_valid():
            data = serializer.validated_data
            parcel = get_object_or_404(Parcel, pk=parcel_id)
            
            try:
                with transaction.atomic():
                    # یافتن حق مالکیت فعال فعلی
                    current_right = Right.objects.get(parcel=parcel, right_type=Right.RightType.OWNERSHIP, is_active=True)
                    
                    # غیرفعال کردن حق فعلی
                    current_right.is_active = False
                    current_right.save()

                    # ایجاد حق جدید برای مالک جدید
                    new_right = Right.objects.create(
                        user_id=data['new_user_id'],
                        parcel=parcel,
                        right_type=Right.RightType.OWNERSHIP,
                        registration_date=data.get('registration_date', datetime.date.today()),
                        is_active=True
                    )

                    # ایجاد منبع اداری برای انتقال و اتصال آن به حق جدید
                    AdministrativeSource.objects.create(
                        type='Ownership Transfer',
                        status='Completed',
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
    def post(self, request, parcel_id, *args, **kwargs):
        serializer = ChangeLandUseSerializer(data=request.data)
        if serializer.is_valid():
            parcel = get_object_or_404(Parcel, pk=parcel_id)
            parcel.requested_land_use = serializer.validated_data['new_land_use']
            parcel.save()
            return Response({"message": "Land use change requested successfully.", "parcel": ParcelSerializer(parcel).data}, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ApproveChangeLandUseAPIView(APIView):
    """
    API برای تایید درخواست تغییر کاربری.
    مقدار `requested_land_use` را به `land_use` منتقل می‌کند.
    """
    def post(self, request, parcel_id, *args, **kwargs):
        parcel = get_object_or_404(Parcel, pk=parcel_id)

        if not parcel.requested_land_use:
            return Response({"error": "No pending land use change request for this parcel."}, status=status.HTTP_400_BAD_REQUEST)

        # انتقال کاربری درخواستی به کاربری اصلی
        parcel.land_use = parcel.requested_land_use
        # پاک کردن فیلد درخواست
        parcel.requested_land_use = None
        parcel.save()

        return Response({"message": "Land use change approved successfully.", "parcel": ParcelSerializer(parcel).data}, status=status.HTTP_200_OK)


class FormalizeRightAPIView(APIView):
    """
    API برای رسمی‌سازی یک حق (مثلا برای قطعه‌ای که سند رسمی نداشته).
    این فرآیند شبیه به "رسمی‌سازی حق" در سناریوی پروژه است.
    """
    def post(self, request, right_id, *args, **kwargs):
        right = get_object_or_404(Right, pk=right_id)
        
        # ایجاد یک منبع اداری جدید برای رسمی‌سازی و اتصال آن به حق
        AdministrativeSource.objects.create(
            type='Right Formalization',
            status='Completed',
            right=right
        )
        return Response({"message": "Right formalized successfully.", "right": RightSerializer(right).data}, status=status.HTTP_200_OK)