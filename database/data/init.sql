-- ۰. فعال‌سازی افزونه مکانی
CREATE EXTENSION IF NOT EXISTS postgis;

-- ۱. ایجاد جدول ارزش‌گذاری (Valuation)
-- این جدول پیش‌نیاز جدول قطعات است.
CREATE TABLE valuation (
    zone_id INTEGER PRIMARY KEY,
    geom GEOMETRY(Polygon, 3857),
    unit_value NUMERIC NOT NULL
);

-- ۲. ایجاد جدول مالکین (Party)
CREATE TABLE party (
    party_id INTEGER PRIMARY KEY,
    national_code VARCHAR(20) NOT NULL,
    name VARCHAR(150) NOT NULL,
    address TEXT,
    party_type INTEGER CHECK (party_type IN (1, 2)) -- 1: حقیقی، 2: حقوقی
);

-- ۳. ایجاد جدول منابع اداری (AdministrativeSource)
CREATE TABLE administrative_source (
    source_id INTEGER PRIMARY KEY,
    source_type VARCHAR(100) NOT NULL,
    status VARCHAR(50)
);

-- ۴. ایجاد جدول قطعات زمین (Parcel)
-- این جدول شامل داده‌های مکانی است و به جدول ارزش‌گذاری متصل می‌شود.
CREATE TABLE parcel (
    parcel_id INTEGER PRIMARY KEY,
    -- تعریف فیلد هندسه با سیستم تصویر پیش‌فرض وب (EPSG:3857)
    geom GEOMETRY(Polygon, 3857),
    land_use VARCHAR(50),
    zone_id INTEGER,
    
    -- تعریف کلید خارجی
    CONSTRAINT fk_parcel_zone FOREIGN KEY (zone_id) 
        REFERENCES valuation(zone_id) ON DELETE SET NULL
);

-- ۵. ایجاد جدول حقوق ملکی (Right)
-- این جدول هسته مرکزی روابط LADM است و به سه جدول دیگر متصل می‌شود.
CREATE TABLE right_table (
    right_id INTEGER PRIMARY KEY,
    party_id INTEGER NOT NULL,
    parcel_id INTEGER NOT NULL,
    right_type INTEGER CHECK (right_type IN (1, 2, 3)), -- 1: مالکیت، 2: اجاره، 3: وقف
    document_ref VARCHAR(100),
    registration_date DATE,
    source_id INTEGER,

    -- تعریف کلیدهای خارجی
    CONSTRAINT fk_right_party FOREIGN KEY (party_id) 
        REFERENCES party(party_id) ON DELETE CASCADE,
        
    CONSTRAINT fk_right_parcel FOREIGN KEY (parcel_id) 
        REFERENCES parcel(parcel_id) ON DELETE CASCADE,
        
    CONSTRAINT fk_right_source FOREIGN KEY (source_id) 
        REFERENCES administrative_source(source_id) ON DELETE SET NULL
);

-- ایجاد ایندکس‌های مکانی و رابطه‌ای برای افزایش سرعت کوئری‌ها
CREATE INDEX idx_parcel_geom ON parcel USING GIST (geom);
CREATE INDEX idx_right_party ON right_table(party_id);
CREATE INDEX idx_right_parcel ON right_table(parcel_id);
