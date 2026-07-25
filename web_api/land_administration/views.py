from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.db import transaction
from django.shortcuts import get_object_or_404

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

                    # 2. ایجاد منبع اداری برای ثبت اولیه
                    source = AdministrativeSource.objects.create(
                        type='Initial Registration',
                        status='Completed'
                    )

                    # 3. ایجاد حق مالکیت برای کاربر
                    right = Right.objects.create(
                        user_id=data['user_id'],
                        parcel=parcel,
                        right_type=data['right_type'],
                        document_ref=data.get('document_ref'),
                        registration_date=data.get('registration_date'),
                        source=source
                    )

                    return Response(
                        {
                            "message": "Parcel registered successfully.",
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
                    # یافتن حق مالکیت فعلی (فرض بر این است که فقط یک مالک وجود دارد)
                    current_right = Right.objects.get(parcel=parcel, right_type=Right.RightType.OWNERSHIP)
                    
                    # غیرفعال کردن حق فعلی (می‌توان آن را حذف کرد یا وضعیتش را تغییر داد)
                    # در اینجا ما آن را حذف می‌کنیم تا تاریخچه شلوغ نشود.
                    # در یک سیستم واقعی، بهتر است یک فیلد status داشته باشیم.
                    current_right.delete()

                    # ایجاد منبع اداری برای انتقال
                    source = AdministrativeSource.objects.create(
                        type='Ownership Transfer',
                        status='Completed'
                    )

                    # ایجاد حق جدید برای مالک جدید
                    new_right = Right.objects.create(
                        user_id=data['new_user_id'],
                        parcel=parcel,
                        right_type=Right.RightType.OWNERSHIP,
                        document_ref=data.get('document_ref'),
                        registration_date=data.get('registration_date'),
                        source=source
                    )
                    return Response(
                        {"message": "Ownership transferred successfully.", "right": RightSerializer(new_right).data},
                        status=status.HTTP_200_OK
                    )
            except Right.DoesNotExist:
                return Response({"error": "No ownership right found for this parcel."}, status=status.HTTP_404_NOT_FOUND)
            except Exception as e:
                return Response({"error": str(e)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ChangeLandUseAPIView(APIView):
    """
    API برای تغییر کاربری یک قطعه.
    این فرآیند شبیه به "تغییر کاربری" در سناریوی پروژه است.
    """
    def post(self, request, parcel_id, *args, **kwargs):
        serializer = ChangeLandUseSerializer(data=request.data)
        if serializer.is_valid():
            parcel = get_object_or_404(Parcel, pk=parcel_id)
            parcel.land_use = serializer.validated_data['new_land_use']
            parcel.save()
            return Response({"message": "Land use changed successfully.", "parcel": ParcelSerializer(parcel).data}, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class FormalizeRightAPIView(APIView):
    """
    API برای رسمی‌سازی یک حق (مثلا برای قطعه‌ای که سند رسمی نداشته).
    این فرآیند شبیه به "رسمی‌سازی حق" در سناریوی پروژه است.
    """
    def post(self, request, right_id, *args, **kwargs):
        right = get_object_or_404(Right, pk=right_id)
        source, created = AdministrativeSource.objects.get_or_create(type='Right Formalization', defaults={'status': 'Completed'})
        right.source = source
        right.save()
        return Response({"message": "Right formalized successfully.", "right": RightSerializer(right).data}, status=status.HTTP_200_OK)