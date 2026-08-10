from django.urls import path
from .views import (
    RegisterParcelAPIView,
    TransferOwnershipAPIView,
    RequestChangeLandUseAPIView,
    ApproveChangeLandUseAPIView,
    ApproveTransferAPIView,
    FormalizeRightAPIView,
    GetParcelByGeometryAPIView,
    UserListAPIView,
)

app_name = 'land_administration'

urlpatterns = [
    path('parcels/register/', RegisterParcelAPIView.as_view(), name='parcel-register'),
    path('parcels/<int:parcel_id>/transfer-ownership/', TransferOwnershipAPIView.as_view(), name='parcel-transfer-ownership'),
    path('parcels/<int:parcel_id>/request-land-use-change/', RequestChangeLandUseAPIView.as_view(), name='parcel-request-land-use-change'),
    path('parcels/<int:parcel_id>/approve-land-use-change/', ApproveChangeLandUseAPIView.as_view(), name='parcel-approve-land-use-change'),
    path('rights/<int:right_id>/formalize/', FormalizeRightAPIView.as_view(), name='right-formalize'), # این مسیر همچنان right_id را می‌گیرد
    path('parcels/<int:parcel_id>/approve-transfer/', ApproveTransferAPIView.as_view(), name='parcel-approve-transfer'), # تغییر یافته
    path('parcels/find-by-geometry/', GetParcelByGeometryAPIView.as_view(), name='parcel-find-by-geometry'),
    path('users/', UserListAPIView.as_view(), name='user-list'),
]