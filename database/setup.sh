#!/bin/bash
set -e

# مسیر پیش‌فرض فایل‌ها در کانتینر (باید از طریق Volume در فایل docker-compose مپ شده باشند)
DATA_DIR="/data"

echo "=== مرحله ۱: اجرای اسکریپت ساخت جداول ==="
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f "$DATA_DIR/init.sql"

echo "=== مرحله ۲: وارد کردن داده‌های شیپ‌فایل ==="
# الف) تبدیل و انتقال شیپ‌فایل‌ها به جداول موقت
# فرض بر این است که نام فایل‌ها parcel.shp و valuation.shp است
shp2pgsql -S -I -s 3857 -W "UTF-8" "$DATA_DIR/zones/zones.shp" public.temp_val | psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"
shp2pgsql -S -I -s 3857 -W "UTF-8" "$DATA_DIR/parcels/parcels.shp" public.temp_parcel | psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"

# ب) درج داده‌ها از جداول موقت به جداول اصلی و حذف جداول موقت
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<-EOSQL
    -- انتقال داده‌های ارزش‌گذاری
    INSERT INTO valuation (zone_id, geom, unit_value)
    SELECT id, geom, value FROM temp_val;

    -- انتقال داده‌های قطعات
    INSERT INTO parcel (parcel_id, geom, land_use, zone_id)
    SELECT id, geom, land_use, zone_id FROM temp_parcel;

    -- پاکسازی جداول موقت
    DROP TABLE temp_val;
    DROP TABLE temp_parcel;
EOSQL

echo "=== مرحله ۳: کپی کردن فایل‌های CSV در دیتابیس ==="
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<-EOSQL
    COPY party(party_id, national_code, name, address, party_type) 
    FROM '$DATA_DIR/Party.csv' DELIMITER ',' CSV HEADER;

    COPY administrative_source(source_id, source_type, status) 
    FROM '$DATA_DIR/AdministrativeSource.csv' DELIMITER ',' CSV HEADER;

    COPY right_table(right_id, party_id, parcel_id, right_type, document_ref, registration_date, source_id) 
    FROM '$DATA_DIR/Right.csv' DELIMITER ',' CSV HEADER;
EOSQL

echo "=== راه‌اندازی با موفقیت به پایان رسید ==="
