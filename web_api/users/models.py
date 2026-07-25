from django.contrib.gis.db import models
from django.contrib.auth.models import AbstractUser

class User(AbstractUser):
    national_code = models.CharField(max_length=20)
    address = models.TextField(null=True, blank=True)
    is_legal = models.BooleanField(default=False, null=True, blank=True)

    class Meta:
        db_table = 'user'

    def __str__(self):
        return self.get_full_name()