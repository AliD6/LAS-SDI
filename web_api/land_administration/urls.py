from django.urls import path
from .views import (
    RegisterParcelAPIView,
    TransferOwnershipAPIView,
    ChangeLandUseAPIView,
    FormalizeRightAPIView,
)

app_name = 'land_administration'

urlpatterns = [
    path('parcels/register/', RegisterParcelAPIView.as_view(), name='register-parcel'),
    path('parcels/<int:parcel_id>/transfer-ownership/', TransferOwnershipAPIView.as_view(), name='transfer-ownership'),
    path('parcels/<int:parcel_id>/change-land-use/', ChangeLandUseAPIView.as_view(), name='change-land-use'),
    path('rights/<int:right_id>/formalize/', FormalizeRightAPIView.as_view(), name='formalize-right'),
]