import './style.css';
import 'ol-layerswitcher/src/ol-layerswitcher.css'
import {Map, View} from 'ol';
import {MousePosition} from 'ol/control.js';
import VectorSource from 'ol/source/Vector.js';
import {get as getProjection, fromLonLat} from 'ol/proj';
import GeoJSON from 'ol/format/GeoJSON';
import LayerSwitcher from 'ol-layerswitcher';
import Select from 'ol/interaction/Select.js';
import {createBox} from 'ol/interaction/Draw.js';
import {Fill, Stroke, Style} from 'ol/style';
import {createStringXY} from 'ol/coordinate.js';
import Overlay from 'ol/Overlay.js';

// Import modularized components
import { baseLayersGroup } from './layers/baseLayers.js';
import { measureLayer, drawVectorLayer } from './layers/vectorLayers.js';
import { IdentifyControl } from './controls/IdentifyControl.js';
import { MeasureControl } from './controls/MeasureControl.js';
import { DrawControl } from './controls/DrawControl.js';
import { initializeIdentify } from './utils/identify.js';
import { initializeMetadataSidebar } from './utils/metadataSidebar.js';
import { MetadataControl } from './controls/MetadataControl.js';
import { openParcelRegistrationModal } from './utils/modals.js';
import { GeoserverLayerControl } from './layerControl.js';
import { initializeSidebarParcelDetails } from './utils/sidebar.js';

document.addEventListener('DOMContentLoaded', () => {
  const layers = [
    baseLayersGroup,
    measureLayer,
    drawVectorLayer
  ];

  const map = new Map({
    target: 'map',
    layers: layers,
    view: new View({
      center: fromLonLat([51.4220, 35.7219]),
      zoom: 12,
      projection: getProjection('EPSG:3857'),
      maxZoom: 22
    })
  });

  // Make map instance globally available for other scripts
  window.olMap = map;

  // Initialize all UI components that depend on the DOM
  initializeSidebarParcelDetails();
  initializeMetadataSidebar();

  // --- CONTROLS ---
  const layerSwitcher = new LayerSwitcher({
    tipLabel: 'Legende',
    groupSelectStyle: 'children',
    layers: baseLayersGroup // Only manage layers within this group
  });
  map.addControl(layerSwitcher);


  const mousePositionControl = new MousePosition({
    coordinateFormat: createStringXY(6),
    projection: 'EPSG:4326',
    className: 'custom-mouse-position',
    target: document.getElementById('mouse-position'),
    undefinedHTML: '&nbsp;',
  });
  map.addControl(mousePositionControl);

  // Create all controls first
  const identifyControl = new IdentifyControl();
  const metadataControl = new MetadataControl({ top: '50px' });
  const measureControl = new MeasureControl();
  const drawPolygonControl = new DrawControl({
    source: drawVectorLayer.getSource(),
    drawType: 'Polygon',
    icon: '✏️',
    title: 'Draw polygon',
    top: '105px',
  });
  const drawRectangleControl = new DrawControl({
    source: drawVectorLayer.getSource(),
    drawType: 'Circle',
    geometryFunction: createBox(),
    icon: '▭',
    title: 'Draw rectangle',
    top: '145px',
  });

  // Set other controls for each control to manage deactivation
  const otherControls = [identifyControl, metadataControl, measureControl, drawPolygonControl, drawRectangleControl];
  identifyControl.setOtherControls(otherControls.filter(c => c !== identifyControl));
  metadataControl.setOtherControls(otherControls.filter(c => c !== metadataControl));
  measureControl.setOtherControls(otherControls.filter(c => c !== measureControl));
  drawPolygonControl.setOtherControls(otherControls.filter(c => c !== drawPolygonControl));
  drawRectangleControl.setOtherControls(otherControls.filter(c => c !== drawRectangleControl));

  // Add all controls to the map
  map.addControl(identifyControl);
  map.addControl(metadataControl);
  map.addControl(measureControl);
  map.addControl(drawPolygonControl);
  map.addControl(drawRectangleControl);

  const geoserverControl = new GeoserverLayerControl({
    url: 'http://localhost:8080/geoserver'
  });
  window.geoserverControlInstance = geoserverControl; // Make it globally accessible
  map.addControl(geoserverControl);

  drawPolygonControl.onDrawEnd = (feature) => {
    openParcelRegistrationModal(feature, drawVectorLayer.getSource(), geoserverControl);
  };

  drawRectangleControl.onDrawEnd = (feature) => {
    openParcelRegistrationModal(feature, drawVectorLayer.getSource(), geoserverControl);
  };

  // --- INTERACTIONS & EVENTS ---

  // Initialize identify functionality
  initializeIdentify(map, identifyControl, geoserverControl);
});