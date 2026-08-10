from django.contrib.gis.utils import LayerMapping
from land_administration.models import Parcel, Valuation


valuation_mapping = {
    # 'id': 'id',
    'value': 'value',
    'name': 'zone_name',
    'geom': 'POLYGON',
}

parcel_mapping = {
    # 'id': 'id',
    'zone': {'id': 'zone_id'},
    'land_use': 'landuse',
    'geom': 'POLYGON',
}

parcel_shp = "/data/parcels/parcels.shp"
zone_shp = "/data/zones/zones.shp"

zone_lm = LayerMapping(Valuation, zone_shp, valuation_mapping, transform=False)
zone_lm.save(strict=True, verbose=True)

parcel_lm = LayerMapping(Parcel, parcel_shp, parcel_mapping, transform=False)
parcel_lm.save(strict=True, verbose=True)

