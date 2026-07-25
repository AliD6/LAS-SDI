#!/bin/sh

# تنظیمات پایه
GEOSERVER_URL="http://geoserver:8080/geoserver/rest"
AUTH="sedreh:ABcd1234!@" # نام کاربری و رمز عبور پیش‌فرض ژئوسرور
WORKSPACE="SDI"
DATASTORE="postgis_store"

# ۱. انتظار برای اجرای کامل ژئوسرور
echo "Waiting for GeoServer to start..."
until curl -s -u $AUTH -f -o /dev/null "$GEOSERVER_URL"; do
    sleep 5
    echo "Still waiting for GeoServer..."
done
echo "GeoServer is UP! Starting configuration..."

# ۲. ایجاد یک Workspace جدید
echo "Creating Workspace: $WORKSPACE"
curl -v -u $AUTH -X POST -H "Content-type: text/xml" \
  -d "<workspace><name>$WORKSPACE</name></workspace>" \
  "$GEOSERVER_URL/workspaces"

# ۳. اتصال به دیتابیس (ایجاد DataStore)
# مقادیر دیتابیس، یوزر و پسورد را مطابق تنظیمات دیتابیس خود تغییر دهید
echo "Creating PostGIS DataStore: $DATASTORE"
curl -v -u $AUTH -X POST -H "Content-type: text/xml" \
  -d "<dataStore>
        <name>$DATASTORE</name>
        <connectionParameters>
          <host>database</host>
          <port>5432</port>
          <database>webgis</database>
          <user>postgres</user>
          <passwd>pass1</passwd>
          <dbtype>postgis</dbtype>
        </connectionParameters>
      </dataStore>" \
  "$GEOSERVER_URL/workspaces/$WORKSPACE/datastores"

# ۴. انتشار لایه‌ها
# به ازای هر جدولی که می‌خواهید منتشر شود، این بخش را کپی کنید
echo "Publishing layer: parcel"
curl -v -u $AUTH -X POST -H "Content-type: text/xml" \
  -d "<featureType><name>parcel</name></featureType>" \
  "$GEOSERVER_URL/workspaces/$WORKSPACE/datastores/$DATASTORE/featuretypes"

echo "Publishing layer: valuation"
curl -v -u $AUTH -X POST -H "Content-type: text/xml" \
  -d "<featureType><name>valuation</name></featureType>" \
  "$GEOSERVER_URL/workspaces/$WORKSPACE/datastores/$DATASTORE/featuretypes"

echo "GeoServer Configuration Completed!"