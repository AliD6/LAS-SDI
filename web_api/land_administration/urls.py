from django.urls import path
from .views import (
    RegisterParcelAPIView,
    TransferOwnershipAPIView,
    RequestChangeLandUseAPIView,
    ApproveChangeLandUseAPIView,
    FormalizeRightAPIView,
)

app_name = 'land_administration'

urlpatterns = [
    path('parcels/register/', RegisterParcelAPIView.as_view(), name='register-parcel'),
    path('parcels/<int:parcel_id>/transfer-ownership/', TransferOwnershipAPIView.as_view(), name='transfer-ownership'),
    path('parcels/<int:parcel_id>/request-land-use-change/', RequestChangeLandUseAPIView.as_view(), name='request-land-use-change'),
    path('parcels/<int:parcel_id>/approve-land-use-change/', ApproveChangeLandUseAPIView.as_view(), name='approve-land-use-change'),
    path('rights/<int:right_id>/formalize/', FormalizeRightAPIView.as_view(), name='formalize-right'),
]