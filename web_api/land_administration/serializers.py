from rest_framework import serializers
from django.contrib.gis.geos import GEOSGeometry
import datetime
from .models import Parcel, Right, AdministrativeSource, Valuation
from users.models import User


class ParcelSerializer(serializers.ModelSerializer):
    geom = serializers.CharField() # دریافت هندسه به صورت WKT

    class Meta:
        model = Parcel
        fields = ['id', 'geom', 'land_use', 'zone']

    def validate_geom(self, value):
        try:
            # تبدیل WKT به آبجکت هندسی جنگو
            geom = GEOSGeometry(value, srid=3857)
            return geom
        except (ValueError, TypeError) as e:
            raise serializers.ValidationError(f"Invalid geometry data: {e}")


class RightSerializer(serializers.ModelSerializer):
    class Meta:
        model = Right
        fields = '__all__'


class RegisterParcelSerializer(serializers.Serializer):
    """
    سریالایزر برای ثبت یک قطعه جدید به همراه مالک آن
    """
    # Parcel fields
    geom = serializers.CharField()
    land_use = serializers.CharField(max_length=50, required=False, allow_blank=True)
    zone_id = serializers.IntegerField(required=False, allow_null=True)

    # Right fields
    user_id = serializers.IntegerField()
    right_type = serializers.ChoiceField(choices=Right.RightType.choices)
    registration_date = serializers.DateField(required=False, default=datetime.date.today)
    document_ref = serializers.CharField(max_length=100, required=False, allow_blank=True)

    def validate_geom(self, value):
        try:
            return GEOSGeometry(value, srid=3857)
        except (ValueError, TypeError) as e:
            raise serializers.ValidationError(f"Invalid geometry data: {e}")

    def validate_zone_id(self, value):
        if value and not Valuation.objects.filter(pk=value).exists():
            raise serializers.ValidationError("Valuation zone with this ID does not exist.")
        return value

    def validate_user_id(self, value):
        if not User.objects.filter(pk=value).exists():
            raise serializers.ValidationError("User with this ID does not exist.")
        return value


class TransferOwnershipSerializer(serializers.Serializer):
    """
    سریالایزر برای انتقال مالکیت یک قطعه
    """
    new_user_id = serializers.IntegerField()
    document_ref = serializers.CharField(max_length=100, required=False, allow_blank=True)
    registration_date = serializers.DateField(required=False, default=datetime.date.today)

    def validate_new_user_id(self, value):
        if not User.objects.filter(pk=value).exists():
            raise serializers.ValidationError("New owner (user) with this ID does not exist.")
        return value


class ChangeLandUseSerializer(serializers.Serializer):
    """سریالایزر برای تغییر کاربری یک قطعه"""
    new_land_use = serializers.CharField(max_length=50)