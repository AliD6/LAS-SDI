import {Control} from 'ol/control.js';
import TileLayer from 'ol/layer/Tile.js';
import TileWMS from 'ol/source/TileWMS.js';
import VectorLayer from 'ol/layer/Vector.js';
import VectorSource from 'ol/source/Vector.js';
import GeoJSON from 'ol/format/GeoJSON.js';
import WMSCapabilities from 'ol/format/WMSCapabilities.js';
import {bbox as bboxStrategy} from 'ol/loadingstrategy.js';
import {Style, Fill, Stroke, Circle as CircleStyle} from 'ol/style.js';

export class GeoserverLayerControl extends Control {
  constructor(opt_options) {
    const options = opt_options || {};

    const element = document.createElement('div');
    element.className = 'geoserver-layers-control ol-unselectable ol-control';
    element.style.top = '60px';
    element.style.right = '10px';
    element.style.position = 'absolute';
    element.style.backgroundColor = 'white';
    element.style.padding = '10px';
    element.style.borderRadius = '4px';
    element.style.maxHeight = '300px';
    element.style.overflowY = 'auto';
    element.style.boxShadow = '0 1px 4px rgba(0,0,0,0.3)';
    element.style.zIndex = '1000';
    element.style.minWidth = '150px';
    
    const title = document.createElement('strong');
    title.innerText = 'GeoServer Layers';
    title.style.display = 'block';
    title.style.marginBottom = '5px';
    title.style.fontSize = '14px';
    element.appendChild(title);

    const contentDiv = document.createElement('div');
    contentDiv.innerText = 'Loading...';
    contentDiv.style.fontSize = '13px';
    element.appendChild(contentDiv);

    super({
      element: element,
      target: options.target,
    });

    this.contentDiv = contentDiv;
    this.geoserverUrl = options.url || 'http://localhost:8080/geoserver';
    this.mapLayers = {};

    this.loadLayers();
  }

  async loadLayers() {
    try {
      const wmsResponse = await fetch(`${this.geoserverUrl}/wms?request=GetCapabilities&service=WMS&version=1.1.1`);
      const wmsText = await wmsResponse.text();
      const wmsParser = new WMSCapabilities();
      const wmsResult = wmsParser.read(wmsText);
      
      let layers = [];
      if (wmsResult && wmsResult.Capability && wmsResult.Capability.Layer && wmsResult.Capability.Layer.Layer) {
        layers = wmsResult.Capability.Layer.Layer;
      }

      let vectorLayerNames = new Set();
      try {
        const wfsResponse = await fetch(`${this.geoserverUrl}/wfs?request=GetCapabilities&service=WFS&version=1.1.0`);
        const wfsText = await wfsResponse.text();
        const domParser = new DOMParser();
        const xmlDoc = domParser.parseFromString(wfsText, "text/xml");
        const featureTypes = xmlDoc.getElementsByTagName("FeatureType");
        for (let i = 0; i < featureTypes.length; i++) {
            const nameNode = featureTypes[i].getElementsByTagName("Name")[0];
            if (nameNode) {
                vectorLayerNames.add(nameNode.textContent);
            }
        }
      } catch (wfsErr) {
        console.warn('Could not fetch WFS capabilities. All layers will fallback to WMS.', wfsErr);
      }

      this.contentDiv.innerHTML = '';

      layers.forEach(layer => {
        const layerName = layer.Name;
        if (!layerName) return; 
        
        const layerTitle = layer.Title || layerName;
        const isVector = vectorLayerNames.has(layerName);

        const row = document.createElement('div');
        row.style.marginTop = '5px';
        row.style.display = 'flex';
        row.style.alignItems = 'center';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.id = `chk-${layerName}`;
        
        checkbox.addEventListener('change', (e) => {
          this.toggleLayer(layerName, layerTitle, isVector, e.target.checked);
        });

        const label = document.createElement('label');
        label.htmlFor = `chk-${layerName}`;
        label.innerText = `${layerTitle} (${isVector ? 'Vector' : 'Raster'})`;
        label.style.marginLeft = '5px';
        label.style.cursor = 'pointer';

        row.appendChild(checkbox);
        row.appendChild(label);
        this.contentDiv.appendChild(row);
      });

      if (layers.length === 0) {
        this.contentDiv.innerHTML = 'No layers found.';
      }

    } catch (error) {
      console.error('Error loading GeoServer layers:', error);
      this.contentDiv.innerHTML = 'Error loading layers.';
    }
  }

  toggleLayer(layerName, layerTitle, isVector, isVisible) {
    const map = this.getMap();
    if (!map) return;

    if (isVisible) {
      if (!this.mapLayers[layerName]) {
        let newLayer;
        // Treat all layers as WMS for display. The identify tool will use WFS for queries.
        console.info(`Loading layer ${layerName} via WMS.`);
        newLayer = new TileLayer({
          source: new TileWMS({
            url: `${this.geoserverUrl}/wms`,
            params: {
              'LAYERS': layerName,
              'TILED': true,
            },
            serverType: 'geoserver',
            crossOrigin: 'anonymous',
          }),
        });
        // We still want to pass the title to the layer for the identify tooltip
        newLayer.set('title', layerTitle);
        this.mapLayers[layerName] = newLayer;
        map.addLayer(newLayer);
      } else {
        this.mapLayers[layerName].setVisible(true);
      }
    } else {
      if (this.mapLayers[layerName]) {
        this.mapLayers[layerName].setVisible(false);
      }
    }
  }
}
