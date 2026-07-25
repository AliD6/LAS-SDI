import './style.css';
import 'ol-layerswitcher/src/ol-layerswitcher.css'
import {Map, View} from 'ol';
import TileLayer from 'ol/layer/Tile';
import OSM from 'ol/source/OSM';
import VectorSource from 'ol/source/Vector';
import {get as getProjection, fromLonLat} from 'ol/proj';
import GeoJSON from 'ol/format/GeoJSON';
import VectorLayer from 'ol/layer/Vector';
import {Circle as CircleStyle, Fill, Stroke, Style} from 'ol/style';
import LayerSwitcher from 'ol-layerswitcher';
import {TileWMS, XYZ} from 'ol/source';
import LayerGroup from 'ol/layer/Group';
import {Control} from 'ol/control';
import Draw, {createBox} from 'ol/interaction/Draw.js';
import Overlay from 'ol/Overlay.js';
import Select from 'ol/interaction/Select.js';
import {getLength} from 'ol/sphere.js';
import {unByKey} from 'ol/Observable.js';


const osm_layer = new TileLayer({
  source: new OSM(),
  type: 'base',
  title: 'OSM',
  visible: true,
  crossOrigin: 'anonymous'
});

const google_map_layer = new TileLayer({
  source: new XYZ({
    url: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    crossOrigin: 'anonymous'
  }),
  type: 'base',
  title: 'Google Maps',
  visible: false
});

const dark_layer = new TileLayer({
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

const bingSource = new XYZ({
  tileUrlFunction: function(tileCoord) {
    const z = tileCoord[0];
    const x = tileCoord[1];
    const y = tileCoord[2];
    const quadKey = tileXYToQuadKey(x, y, z);
    const subdomain = Math.abs(x + y) % 4;
    return `https://ecn.t${subdomain}.tiles.virtualearth.net/tiles/a${quadKey}.jpeg?g=1`;
  },
  crossOrigin: 'anonymous',
  maxZoom: 19
});

const bing_layer = new TileLayer({
  source: bingSource,
  type: 'base',
  title: 'Bing',
  visible: false
});

const base_layers = new LayerGroup({
  layers: [osm_layer, google_map_layer, dark_layer, bing_layer],
  visible: true,
  title: 'Base Maps'
});

const measureSource = new VectorSource();
const measureLayer = new VectorLayer({
  source: measureSource,
  style: new Style({
    fill: new Fill({
      color: 'rgba(255, 255, 255, 0.2)',
    }),
    stroke: new Stroke({
      color: '#ffcc33',
      width: 2,
    }),
    image: new CircleStyle({
      radius: 7,
      fill: new Fill({
        color: '#ffcc33',
      }),
    }),
  }),
});
const vector_layer = new VectorLayer();
const layers = [
  base_layers, vector_layer, measureLayer
];

const map = new Map({
  target: 'map',
  layers:layers,
  view: new View({
    center: fromLonLat([50.87357, 35.84807]),
    zoom: 11,
    projection: getProjection('EPSG:3857'),
    maxZoom: 22
  })
});

const layerSwitcher = new LayerSwitcher({
  tipLabel: 'Legende',
  groupSelectStyle: 'children'
});
map.addControl(layerSwitcher);


class IdentifyControl extends Control {
  constructor(opt_options) {
    const options = opt_options || {};

    const button = document.createElement('button');
    button.innerHTML = 'ℹ️';
    button.title = 'Identify Tool';

    const element = document.createElement('div');
    element.className = 'ol-unselectable ol-control identify-control';
    element.style.top = '10px';
    element.style.right = '10px';
    element.style.position = 'absolute';
    element.style.backgroundColor = 'white';
    element.style.padding = '5px';
    element.style.borderRadius = '4px';
    element.style.boxShadow = '0 1px 4px rgba(0,0,0,0.3)';
    element.appendChild(button);

    super({
      element: element,
      target: options.target
    });
    
    this.active = false;

    button.addEventListener('click', () => {
      this.active = !this.active;
      if (this.active) {
        button.classList.add('active');
        button.style.backgroundColor = 'lightblue';
      } else {
        button.classList.remove('active');
        button.style.backgroundColor = '';
      }

      this.dispatchEvent({
        type: 'change:active',
        active: this.active
      });
    });
    }
    }

    const identifyControl = new IdentifyControl();
    map.addControl(identifyControl);

class MeasureControl extends Control {
  constructor(opt_options) {
    const options = opt_options || {};

    const button = document.createElement('button');
    button.innerHTML = '📏';
    button.title = 'Measure distance';

    const element = document.createElement('div');
    element.className = 'ol-unselectable ol-control measure-control';
    element.style.top = '65px';
    element.style.left = '.5em';
    element.style.backgroundColor = 'white';
    element.style.padding = '5px';
    element.style.borderRadius = '4px';
    element.style.boxShadow = '0 1px 4px rgba(0,0,0,0.3)';
    element.appendChild(button);

    super({
      element: element,
      target: options.target,
    });

    this.active = false;
    this.draw = null;
    this.sketch = null;
    this.helpTooltipElement = null;
    this.helpTooltip = null;
    this.measureTooltipElement = null;
    this.measureTooltip = null;
    this.pointerMoveListener = null;
    this.drawListeners = [];

    button.addEventListener('click', this.handleClick.bind(this), false);
  }

  setMap(map) {
    super.setMap(map);
    if (!map) {
      this.removeInteraction();
    }
  }

  handleClick() {
    this.active = !this.active;
    const button = this.element.querySelector('button');
    if (this.active) {
      button.classList.add('active');
      button.style.backgroundColor = 'lightblue';
      this.addInteraction();
    } else {
      button.classList.remove('active');
      button.style.backgroundColor = '';
      this.removeInteraction();
    }
  }

  addInteraction() {
    const map = this.getMap();
    this.draw = new Draw({
      source: measureSource,
      type: 'LineString',
      style: new Style({
        fill: new Fill({color: 'rgba(255, 255, 255, 0.2)'}),
        stroke: new Stroke({color: 'rgba(0, 0, 0, 0.5)', lineDash: [10, 10], width: 2}),
        image: new CircleStyle({
          radius: 5,
          stroke: new Stroke({color: 'rgba(0, 0, 0, 0.7)'}),
          fill: new Fill({color: 'rgba(255, 255, 255, 0.2)'}),
        }),
      }),
    });
    map.addInteraction(this.draw);

    this.createMeasureTooltip();
    this.createHelpTooltip();

    this.pointerMoveListener = map.on('pointermove', this.handlePointerMove.bind(this));

    let listener;
    const drawStart = this.draw.on('drawstart', (evt) => {
      this.sketch = evt.feature;
      let tooltipCoord = evt.coordinate;
      listener = this.sketch.getGeometry().on('change', (evt) => {
        const geom = evt.target;
        const output = this.formatLength(geom);
        tooltipCoord = geom.getLastCoordinate();
        this.measureTooltipElement.innerHTML = output;
        this.measureTooltip.setPosition(tooltipCoord);
      });
    });

    const drawEnd = this.draw.on('drawend', (evt) => {
      const staticTooltipElement = document.createElement('div');
      staticTooltipElement.className = 'ol-tooltip ol-tooltip-static measure-tooltip';
      staticTooltipElement.innerHTML = this.measureTooltipElement.innerHTML;

      const staticTooltip = new Overlay({
        element: staticTooltipElement,
        offset: [0, -7],
        positioning: 'bottom-center',
        position: evt.feature.getGeometry().getLastCoordinate(),
      });
      map.addOverlay(staticTooltip);

      unByKey(listener);
      this.sketch = null;
      this.measureTooltipElement.innerHTML = '';
    });

    this.drawListeners = [drawStart, drawEnd];
  }

  removeInteraction() {
    const map = this.getMap();
    if (!map) return;

    if (this.draw) {
      map.removeInteraction(this.draw);
      this.draw = null;
    }

    map.getOverlays().getArray().slice().forEach((overlay) => {
      const element = overlay.getElement();
      if (element && (element.classList.contains('measure-tooltip') || element.classList.contains('ol-tooltip-help'))) {
        map.removeOverlay(overlay);
      }
    });

    unByKey(this.pointerMoveListener);
    this.pointerMoveListener = null;
    unByKey(this.drawListeners);
    this.drawListeners = [];

    measureSource.clear();
    this.sketch = null;
  }

  handlePointerMove(evt) {
    if (evt.dragging) return;
    let helpMsg = 'Click to start drawing';
    if (this.sketch) helpMsg = 'Click to continue drawing the line';
    this.helpTooltipElement.innerHTML = helpMsg;
    this.helpTooltip.setPosition(evt.coordinate);
    this.helpTooltipElement.classList.remove('hidden');
  }

  createHelpTooltip() {
    if (this.helpTooltipElement) this.helpTooltipElement.remove();
    this.helpTooltipElement = document.createElement('div');
    this.helpTooltipElement.className = 'ol-tooltip ol-tooltip-help hidden';
    this.helpTooltip = new Overlay({
      element: this.helpTooltipElement,
      offset: [15, 0],
      positioning: 'center-left',
    });
    this.getMap().addOverlay(this.helpTooltip);
  }

  createMeasureTooltip() {
    if (this.measureTooltipElement) this.measureTooltipElement.remove();
    this.measureTooltipElement = document.createElement('div');
    this.measureTooltipElement.className = 'ol-tooltip ol-tooltip-measure measure-tooltip';
    this.measureTooltip = new Overlay({
      element: this.measureTooltipElement,
      offset: [0, -15],
      positioning: 'bottom-center',
      stopEvent: false,
      insertFirst: false,
    });
    this.getMap().addOverlay(this.measureTooltip);
  }

  formatLength(line) {
    const length = getLength(line);
    let output;
    if (length > 100) {
      output = Math.round((length / 1000) * 100) / 100 + ' ' + 'km';
    } else {
      output = Math.round(length * 100) / 100 + ' ' + 'm';
    }
    return output;
  }
}

map.addControl(new MeasureControl());

    const vectorDarkStyles = new Style({
    fill: new Fill({
      color: 'rgb(0,0,0,0)'
    }),
    stroke : new Stroke({
      color: 'rgb(255,255,255,1)'
    })
    })


    function add_vector_layer(feature){
    vector_layer.setSource(new VectorSource({
    features : new GeoJSON().readFeatures(feature.geom)
    }))
    const extent = vector_layer.getSource().getExtent();
    map.getView().fit(extent, {
      size: map.getSize(),
      maxZoom: 16,
      duration: 1500
    })
    }

    const source = new VectorSource();
    const draw_vector_layer = new VectorLayer({
      source: source,
    });
    draw_vector_layer.setZIndex(9999);
    map.addLayer(draw_vector_layer);

    class DrawControl extends Control {
      constructor(opt_options) {
        const options = opt_options || {};

        const button = document.createElement('button');
        button.innerHTML = options.icon || '✏️';
        button.title = options.title || 'Draw shape';

        const element = document.createElement('div');
        element.className = 'ol-unselectable ol-control draw-control';
        element.style.top = options.top || '105px';
        element.style.left = '.5em';
        element.style.backgroundColor = 'white';
        element.style.padding = '5px';
        element.style.borderRadius = '4px';
        element.style.boxShadow = '0 1px 4px rgba(0,0,0,0.3)';
        element.appendChild(button);

        super({
          element: element,
          target: options.target,
        });

        this.active = false;
        this.draw = null;
        this.drawType = options.drawType || 'Polygon';
        this.geometryFunction = options.geometryFunction;
        this.source = options.source;

        button.addEventListener('click', this.handleClick.bind(this), false);
      }

      setMap(map) {
        super.setMap(map);
        if (!map) {
          this.removeInteraction();
        }
      }

      handleClick() {
        this.active = !this.active;
        const button = this.element.querySelector('button');
        if (this.active) {
          button.classList.add('active');
          button.style.backgroundColor = 'lightblue';
          this.addInteraction();
        } else {
          button.classList.remove('active');
          button.style.backgroundColor = '';
          this.removeInteraction();
        }
      }

      addInteraction() {
        const map = this.getMap();
        if (!map) return;

        this.draw = new Draw({
          source: this.source,
          type: this.drawType,
          geometryFunction: this.geometryFunction,
          style: new Style({
            fill: new Fill({ color: 'rgba(255, 255, 255, 0.2)' }),
            stroke: new Stroke({ color: '#3399CC', width: 2 }),
            image: new CircleStyle({
              radius: 5,
              stroke: new Stroke({ color: '#3399CC', width: 1 }),
              fill: new Fill({ color: 'rgba(255, 255, 255, 0.2)' }),
            }),
          }),
        });

        map.addInteraction(this.draw);

        this.draw.on('drawend', (event) => {
          this.active = false;
          const button = this.element.querySelector('button');
          button.classList.remove('active');
          button.style.backgroundColor = '';

          const feature = event.feature;

          if (map && this.draw) {
            map.removeInteraction(this.draw);
            this.draw = null;
          }

          setTimeout(() => {
            openNameModal(feature);
          }, 100);
        });
      }

      removeInteraction() {
        const map = this.getMap();
        if (!map) return;
        if (this.draw) {
          map.removeInteraction(this.draw);
          this.draw = null;
        }
      }
    }

    map.addControl(new DrawControl({
      source: source,
      drawType: 'Polygon',
      icon: '✏️',
      title: 'Draw polygon',
      top: '105px',
    }));

    map.addControl(new DrawControl({
      source: source,
      drawType: 'Circle',
      geometryFunction: createBox(),
      icon: '▭',
      title: 'Draw rectangle',
      top: '145px',
    }));

    const selectInteraction = new Select({
      layers: [draw_vector_layer],
      style: new Style({
        stroke: new Stroke({
          color: '#ff6600',
          width: 3,
        }),
        fill: new Fill({
          color: 'rgba(255, 102, 0, 0.1)',
        }),
      }),
    });
    map.addInteraction(selectInteraction);

    const selectTooltipElement = document.createElement('div');
    selectTooltipElement.className = 'draw-select-tooltip';
    selectTooltipElement.style.position = 'absolute';
    selectTooltipElement.style.background = 'rgba(0, 0, 0, 0.85)';
    selectTooltipElement.style.color = 'white';
    selectTooltipElement.style.padding = '10px';
    selectTooltipElement.style.borderRadius = '4px';
    selectTooltipElement.style.whiteSpace = 'nowrap';
    selectTooltipElement.style.zIndex = '10001';
    selectTooltipElement.style.display = 'none';
    selectTooltipElement.style.fontFamily = 'Arial, sans-serif';
    selectTooltipElement.style.fontSize = '12px';

    const selectTooltipOverlay = new Overlay({
      element: selectTooltipElement,
      offset: [10, 0],
      positioning: 'center-left'
    });
    map.addOverlay(selectTooltipOverlay);

    selectInteraction.getFeatures().on('change:length', () => {
      const selectedFeatures = selectInteraction.getFeatures();
      if (selectedFeatures.getLength() > 0) {
        const feature = selectedFeatures.item(0);
        const featureName = feature.get('name') || 'Unnamed';
        
        selectTooltipElement.innerHTML = `
          <div style="margin-bottom: 8px;"><strong>${featureName}</strong></div>
          <div style="display: flex; gap: 5px;">
            <button id="delete-btn" style="padding: 4px 8px; background: #ff4444; color: white; border: none; border-radius: 3px; cursor: pointer; font-size: 11px;">Delete</button>
            <button id="download-btn" style="padding: 4px 8px; background: #4444ff; color: white; border: none; border-radius: 3px; cursor: pointer; font-size: 11px;">Download</button>
          </div>
        `;
        
        const geom = feature.getGeometry();
        const extent = geom.getExtent();
        const center = [
          (extent[0] + extent[2]) / 2,
          (extent[1] + extent[3]) / 2
        ];
        selectTooltipOverlay.setPosition(center);
        selectTooltipElement.style.display = 'block';

        document.getElementById('delete-btn').addEventListener('click', () => {
          source.removeFeature(feature);
          selectTooltipElement.style.display = 'none';
          selectInteraction.getFeatures().clear();
        });

        document.getElementById('download-btn').addEventListener('click', () => {
          const geojsonFormat = new GeoJSON();
          const geojson = geojsonFormat.writeFeature(feature, {
            dataProjection: 'EPSG:4326',
            featureProjection: map.getView().getProjection(),
          });
          const blob = new Blob([geojson], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `${featureName || 'feature'}.geojson`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        });
      } else {
        selectTooltipElement.style.display = 'none';
      }
    });

    function openNameModal(feature) {
    const name = prompt("نام پلیگون را وارد کنید:");
    if (name) {
    feature.set('name', name);

    const geojsonFormat = new GeoJSON();
    const geojson = JSON.parse(geojsonFormat.writeFeature(feature, {
      dataProjection: 'EPSG:4326',
      featureProjection: map.getView().getProjection(),
    }));
    console.log(typeof geojson)

    fetch('http://localhost:8000/farm/create/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({
        "geom": geojson.geometry,"name":name
      }),
    }).then(response => {
      if (response.ok) {
        alert('پلیگون با موفقیت ارسال شد.');
        authorized()
      } else {
        alert('خطا در ارسال پلیگون.');
      }
    }).catch(err => {
      alert('خطا در ارتباط با سرور.');
    });
    } else {
    source.removeFeature(feature);
    }
    }



    const tooltipElement = document.createElement('div');
    tooltipElement.className = 'map-tooltip';
    tooltipElement.style.position = 'absolute';
    tooltipElement.style.background = 'rgba(0, 0, 0, 0.85)';
    tooltipElement.style.color = 'white';
    tooltipElement.style.padding = '10px 15px';
    tooltipElement.style.borderRadius = '6px';
    tooltipElement.style.whiteSpace = 'nowrap';
    tooltipElement.style.pointerEvents = 'auto'; 
    tooltipElement.style.zIndex = '10000';

    const tooltipOverlay = new Overlay({
      element: tooltipElement,
      offset: [10, 0],
      positioning: 'center-left'
    });
    map.addOverlay(tooltipOverlay);

    map.on('singleclick', (evt) => {
      if (!identifyControl.active) {
        tooltipElement.style.display = 'none';
        return;
      }

      let content = `<div style="text-align: right; margin-bottom: 5px;"><span class="close-tooltip" style="cursor: pointer; font-size: 14px; font-weight: bold; color: #ff4d4d;">✖</span></div>`;
      content += `<b>Coordinates:</b> ${evt.coordinate.map(c => c.toFixed(2)).join(', ')}<br>`;

      let featureFound = false;
      map.forEachFeatureAtPixel(evt.pixel, (feature, layer) => {
        featureFound = true;
        const layerTitle = layer ? (layer.get('title') || layer.get('name') || 'Vector Feature') : 'Feature';
        content += `<hr><b>${layerTitle}</b><br>`;
        const props = feature.getProperties();
        for (const key in props) {
          if (key !== 'geometry' && key !== 'geom' && typeof props[key] !== 'object') {
            content += `<i>${key}</i>: ${props[key]}<br>`;
          }
        }
      }, { hitTolerance: 5 });
    const viewResolution = map.getView().getResolution();
    const identifyPromises = [];

    const processLayerForIdentify = (layer) => {
      if (layer instanceof LayerGroup) {
        layer.getLayers().forEach(processLayerForIdentify);
      } else if (layer.getVisible() && typeof layer.getSource === 'function') {
        const source = layer.getSource();
        // Check if it's a GeoServer WMS layer that we can identify via WFS
        if (source instanceof TileWMS && source.getParams().LAYERS && source.getUrls()) {
          const wfsUrl = source.getUrls()[0].replace('/wms', '/wfs');
          const layerName = source.getParams().LAYERS;

          // Create a small bounding box around the click coordinate to use for intersection
          const buffer = map.getView().getResolution() * 2; // 2 pixel buffer
          const click_geom = `POLYGON((${evt.coordinate[0] - buffer} ${evt.coordinate[1] - buffer}, ${evt.coordinate[0] + buffer} ${evt.coordinate[1] - buffer}, ${evt.coordinate[0] + buffer} ${evt.coordinate[1] + buffer}, ${evt.coordinate[0] - buffer} ${evt.coordinate[1] + buffer}, ${evt.coordinate[0] - buffer} ${evt.coordinate[1] - buffer}))`;

          const wfsParams = new URLSearchParams({
            service: 'WFS',
            version: '1.1.0',
            request: 'GetFeature',
            typeName: layerName,
            outputFormat: 'application/json',
            srsName: 'EPSG:3857',
            cql_filter: `INTERSECTS(geom, SRID=3857;${click_geom})`
          });

          const url = `${wfsUrl}?${wfsParams.toString()}`;

          identifyPromises.push(
            fetch(url)
              .then((res) => res.json())
              .then((data) => {
                if (data.features && data.features.length > 0) {
                  featureFound = true;
                  const title = layer.get('title') || layerName;
                  data.features.forEach(f => {
                    content += `<hr style="border-color: #555;"><b>${title}</b><br>`;
                    for (const key in f.properties) {
                      // Exclude geometry and bounding box from the tooltip
                      if (key.toLowerCase() !== 'geom' && key.toLowerCase() !== 'geometry' && key.toLowerCase() !== 'bbox') {
                        content += `<i>${key}</i>: ${f.properties[key]}<br>`;
                      }
                    }
                  });
                }
              })
              .catch(err => console.error("WFS Identify error for layer " + layerName, err))
          );
        }
      }
    };
    map.getLayers().forEach(processLayerForIdentify);

  Promise.all(identifyPromises).then(() => {
    tooltipElement.innerHTML = content;
    tooltipOverlay.setPosition(evt.coordinate);
    tooltipElement.style.display = 'block';
    
    const closeBtn = tooltipElement.querySelector('.close-tooltip');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        tooltipElement.style.display = 'none';
      });
    }
  });
});

identifyControl.addEventListener('change:active', (evt) => {
    if (!evt.active) {
        tooltipElement.style.display = 'none';
    }
});



import { GeoserverLayerControl } from './layerControl.js';

const geoserverControl = new GeoserverLayerControl({
  url: 'http://localhost:8080/geoserver'
});
map.addControl(geoserverControl);

export {add_vector_layer}