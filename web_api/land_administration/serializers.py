from rest_framework import serializers
from django.contrib.gis.geos import GEOSGeometry
import json
import datetime
from .models import Parcel, Right, AdministrativeSource, Valuation
from users.models import User


class ParcelSerializer(serializers.ModelSerializer):
    geom = serializers.CharField() # دریافت هندسه به صورت WKT

    class Meta:
        model = Parcel
        fields = ['id', 'geom', 'land_use', 'zone', 'requested_land_use']

    def validate_geom(self, value):
        try:
            # این تابع می‌تواند هم رشته WKT و هم رشته حاوی GeoJSON را مدیریت کند
            geom_input = value
            if isinstance(geom_input, str):
                try:
                    # ابتدا تلاش می‌کنیم رشته را به عنوان JSON پارس کنیم
                    # این کار برای حالتی است که فرانت‌اند آبجکت را stringify کرده باشد
                    geom_input = json.loads(geom_input)
                except json.JSONDecodeError:
                    # اگر پارس نشد، فرض می‌کنیم که یک رشته WKT است
                    pass
            
            # 1. Create the geometry object from the input.
            geom = GEOSGeometry(str(geom_input))
            # 2. Set the SRID to 3857, because we know the coordinates are from a web map.
            geom.srid = 3857
            return geom
        except (ValueError, TypeError, json.JSONDecodeError) as e:
            raise serializers.ValidationError(f"Invalid geometry data: {e}. Input must be a WKT string or a GeoJSON object/string.")


class RightSerializer(serializers.ModelSerializer):
    class Meta:
        model = Right
        fields = '__all__'


class ValuationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Valuation
        fields = ['id', 'name', 'value']


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'national_code']


class UserListSerializer(serializers.ModelSerializer):
    """سریالایزر برای نمایش لیست کاربران با فیلدهای مشخص."""
    class Meta:
        model = User
        fields = ['id', 'first_name', 'last_name', 'national_code', 'is_legal']


class AdministrativeSourceSerializer(serializers.ModelSerializer):
    class Meta:
        model = AdministrativeSource
        fields = ['id', 'type', 'status', 'document_ref']


class RightDetailSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    # Use 'administrativesource_set' for the reverse relationship from Right to AdministrativeSource
    administrative_sources = AdministrativeSourceSerializer(many=True, read_only=True, source='administrativesource_set')

    class Meta:
        model = Right
        fields = ['id', 'right_type', 'registration_date', 'is_active', 'expire_date', 'user', 'administrative_sources']


class ParcelDetailSerializer(serializers.ModelSerializer):
    # Return geom as WKT string for output
    geom = serializers.CharField(source='geom.wkt', read_only=True)
    zone = ValuationSerializer(read_only=True)
    # Use 'right_set' for the reverse relationship from Parcel to Right
    rights = RightDetailSerializer(many=True, read_only=True, source='right_set')

    class Meta:
        model = Parcel
        fields = ['id', 'geom', 'land_use', 'requested_land_use', 'zone', 'rights']


# --- Input Serializers ---

class RegisterParcelSerializer(serializers.Serializer):
    """
    سریالایزر برای ثبت یک قطعه جدید
    """
    # Parcel fields
    geom = serializers.CharField()
    land_use = serializers.CharField(max_length=50, required=False, allow_blank=True)
    zone_id = serializers.IntegerField(required=False, allow_null=True)

    def validate_geom(self, value):
        try:
            # این تابع می‌تواند هم رشته WKT و هم رشته حاوی GeoJSON را مدیریت کند
            geom_input = value
            if isinstance(geom_input, str):
                try:
                    # ابتدا تلاش می‌کنیم رشته را به عنوان JSON پارس کنیم
                    geom_input = json.loads(geom_input)
                except json.JSONDecodeError:
                    # اگر پارس نشد، فرض می‌کنیم که یک رشته WKT است
                    pass
            
            # 1. Create the geometry object from the input.
            geom = GEOSGeometry(str(geom_input))
            # 2. Set the SRID to 3857.
            geom.srid = 3857
            return geom
        except (ValueError, TypeError, json.JSONDecodeError) as e:
            raise serializers.ValidationError(f"Invalid geometry data: {e}. Input must be a WKT string or a GeoJSON object/string.")

    def validate_zone_id(self, value):
        if value and not Valuation.objects.filter(pk=value).exists():
            raise serializers.ValidationError("Valuation zone with this ID does not exist.")
        return value


class TransferOwnershipSerializer(serializers.Serializer):
    """
    سریالایزر برای انتقال مالکیت یک قطعه
    """
    new_user_national_code = serializers.CharField()
    document_ref = serializers.CharField(max_length=100, required=False, allow_blank=True)
    registration_date = serializers.DateField(required=False, default=datetime.date.today)

    def validate_new_user_id(self, value):
        if not User.objects.filter(pk=value).exists():
            raise serializers.ValidationError("New owner (user) with this ID does not exist.")
        return value


class ChangeLandUseSerializer(serializers.Serializer):
    """سریالایزر برای تغییر کاربری یک قطعه"""
    new_land_use = serializers.CharField(max_length=50)


class GeometryInputSerializer(serializers.Serializer):
    """
    سریالایزر برای دریافت هندسه به عنوان ورودی
    """
    geom = serializers.CharField(help_text="Geometry in WKT or GeoJSON string format.")

    def validate_geom(self, value):
        try:
            # این تابع می‌تواند هم رشته WKT و هم رشته حاوی GeoJSON را مدیریت کند
            geom_input = value
            if isinstance(geom_input, str):
                try:
                    # ابتدا تلاش می‌کنیم رشته را به عنوان JSON پارس کنیم
                    geom_input = json.loads(geom_input)
                except json.JSONDecodeError:
                    # اگر پارس نشد، فرض می‌کنیم که یک رشته WKT است
                    pass
            
            # 1. Create the geometry object from the input.
            geom = GEOSGeometry(str(geom_input))
            # 2. Set the SRID to 3857.
            geom.srid = 3857
            return geom
        except (ValueError, TypeError, json.JSONDecodeError) as e:
            raise serializers.ValidationError(f"Invalid geometry data: {e}. Input must be a WKT string or a GeoJSON object/string.")