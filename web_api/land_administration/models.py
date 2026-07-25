from django.contrib.gis.db import models
from users.models import User

class Valuation(models.Model):
    geom = models.PolygonField(srid=3857)
    name = models.CharField(max_length=40)
    value = models.DecimalField(max_digits=15, decimal_places=2)

    class Meta:
        db_table = 'valuation'

    def __str__(self):
        return f"Zone {self.name}"


class AdministrativeSource(models.Model):
    type = models.CharField(max_length=100)
    status = models.CharField(max_length=50, null=True, blank=True)
    document_ref = models.CharField(max_length=100, null=True, blank=True)
    right = models.ForeignKey(
        'Right', 
        on_delete=models.SET_NULL, 
        null=True
    )

    class Meta:
        db_table = 'administrative_source'


class Parcel(models.Model):
    geom = models.PolygonField(srid=3857)
    land_use = models.CharField(max_length=50, null=True, blank=True)
    requested_land_use = models.CharField(max_length=50, null=True, blank=True)
    zone = models.ForeignKey(
        Valuation, 
        on_delete=models.SET_NULL, 
        null=True
    )

    class Meta:
        db_table = 'parcel'

    def __str__(self):
        return f"Parcel {self.id}"


class Right(models.Model):
    class RightType(models.IntegerChoices):
        OWNERSHIP = 1, 'مالکیت'
        LEASE = 2, 'اجاره'
        ENDOWMENT = 3, 'وقف'

    user = models.ForeignKey(
        User, 
        on_delete=models.CASCADE
    )
    parcel = models.ForeignKey(
        Parcel, 
        on_delete=models.CASCADE
    )
    right_type = models.IntegerField(choices=RightType.choices, null=True, blank=True)
    registration_date = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    expire_date = models.DateField(null=True, blank=True)

    class Meta:
        db_table = 'right'

    def __str__(self):
        return f"Right {self.id} for {self.parcel}"