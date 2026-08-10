import TileLayer from 'ol/layer/Tile';
import OSM from 'ol/source/OSM';
import XYZ from 'ol/source/XYZ';
import LayerGroup from 'ol/layer/Group';

const osmLayer = new TileLayer({
  source: new OSM(),
  type: 'base',
  title: 'OSM',
  visible: true,
  crossOrigin: 'anonymous'
});

const googleMapLayer = new TileLayer({
  source: new XYZ({
    url: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    crossOrigin: 'anonymous'
  }),
  type: 'base',
  title: 'Google Maps',
  visible: false
});

const darkLayer = new TileLayer({
  source: new XYZ({
    url: 'https://{a-d}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attributions: [
      '© <a href="https://carto.com/attributions">CARTO</a>',
      '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    ],
    crossOrigin: 'anonymous'
  }),
  visible: false,
  type: 'base',
  title: 'Dark'
});

function tileXYToQuadKey(x, y, z) {
  let quadKey = '';
  for (let i = z; i > 0; i--) {
    let digit = 0;
    const mask = 1 << (i - 1);
    if ((x & mask) !== 0) digit += 1;
    if ((y & mask) !== 0) digit += 2;
    quadKey += digit.toString();
  }
  return quadKey;
}

const bingLayer = new TileLayer({
  source: new XYZ({
    tileUrlFunction: tileCoord => `https://ecn.t${Math.abs(tileCoord[1] + tileCoord[2]) % 4}.tiles.virtualearth.net/tiles/a${tileXYToQuadKey(tileCoord[1], tileCoord[2], tileCoord[0])}.jpeg?g=1`,
    crossOrigin: 'anonymous',
    maxZoom: 19
  }),
  type: 'base',
  title: 'Bing',
  visible: false
});

export const baseLayersGroup = new LayerGroup({
  layers: [osmLayer, googleMapLayer, darkLayer, bingLayer],
  title: 'Base Maps'
});