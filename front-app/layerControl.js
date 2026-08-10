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
    element.style.top = '95px';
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
    this.legendElement = this.createLegendElement();
    this.layersLoaded = false; // Flag to ensure layers are loaded only once
  }

  createLegendElement() {
    const legend = document.createElement('div');
    legend.id = 'map-legend';
    legend.className = 'ol-unselectable ol-control';
    legend.style.position = 'absolute';
    legend.style.bottom = '10px';
    legend.style.left = '10px';
    legend.style.backgroundColor = 'rgba(255, 255, 255, 0.85)';
    legend.style.padding = '10px';
    legend.style.borderRadius = '5px';
    legend.style.boxShadow = '0 1px 4px rgba(0,0,0,0.3)';
    legend.style.zIndex = '1000';
    legend.style.display = 'none'; // Initially hidden

    const legendItems = [
      { color: '#FFFF99', label: 'مسکونی' },
      { color: '#FF6666', label: 'تجاری' },
      { color: '#6699FF', label: 'اداری' }
    ];

    let content = '<strong style="display: block; margin-bottom: 5px; font-size: 14px; text-align: right;">راهنمای نقشه</strong>';
    legendItems.forEach(item => {
      // Use flexbox for proper alignment regardless of label length
      content += `<div style="display: flex; justify-content: flex-end; align-items: center; margin-top: 3px;">
                    <span style="margin-left: 5px;margin-right: 5px; vertical-align: middle; font-size: 13px;">${item.label}</span>
                    <span style="display: inline-block; width: 15px; height: 15px; background-color: ${item.color}; border: 1px solid #555; flex-shrink: 0;"></span>
                  </div>`;
    });

    legend.innerHTML = content;
    return legend;
  }

  loadLayers() {
    // Static definition of layers instead of dynamic GetCapabilities requests
    const staticLayers = [
      { name: 'LAS:parcel_joined', title: 'Parcels', isVector: true, defaultVisible: true, zIndex: 10 },
      { name: 'LAS:valuation', title: 'Valuation Zones', isVector: true, defaultVisible: false, zIndex: 5 }
    ];
    
    // Clear the 'Loading...' message
    this.contentDiv.innerHTML = '';
    
    if (staticLayers.length === 0) {
      this.contentDiv.innerHTML = 'No layers found.';
      return;
    }
    
    staticLayers.forEach(layer => {
      const layerName = layer.name;
      const layerTitle = layer.title;
      const isVector = layer.isVector;
      const zIndex = layer.zIndex;
      
      const row = document.createElement('div');
      row.style.marginTop = '5px';
      row.style.display = 'flex';
      row.style.alignItems = 'center';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.id = `chk-${layerName.replace(':', '-')}`; // Ensure valid ID
      
      checkbox.addEventListener('change', (e) => {
        this.toggleLayer(layerName, layerTitle, isVector, e.target.checked, zIndex);
      });

      const label = document.createElement('label');
      label.htmlFor = `chk-${layerName.replace(':', '-')}`;
      label.innerText = `${layerTitle} (${isVector ? 'Vector' : 'Raster'})`;
      label.style.marginLeft = '5px';
      label.style.cursor = 'pointer';
      
      row.appendChild(checkbox);
      row.appendChild(label);
      this.contentDiv.appendChild(row);

      // Set default visibility
      if (layer.defaultVisible) {
        checkbox.checked = true;
        this.toggleLayer(layerName, layerTitle, isVector, true, zIndex);
      }
    });
  }

  toggleLayer(layerName, layerTitle, isVector, isVisible, zIndex) {
    const map = this.getMap();
    if (!map) return;

    if (isVisible) {
      // Show legend if the parcels layer is toggled on
      if (layerName === 'LAS:parcel_joined') {
        this.legendElement.style.display = 'block';
      }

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
          zIndex: zIndex, // Set the stacking order
        });
        // Use a custom property to avoid being picked up by the LayerSwitcher
        newLayer.set('identify_title', layerTitle);
        this.mapLayers[layerName] = newLayer;
        map.addLayer(newLayer);
      } else {
        this.mapLayers[layerName].setVisible(true);
      }
    } else {
      // Hide legend if the parcels layer is toggled off
      if (layerName === 'LAS:parcel_joined') {
        this.legendElement.style.display = 'none';
      }

      if (this.mapLayers[layerName]) {
        this.mapLayers[layerName].setVisible(false);
      }
    }
  }

  setMap(map) {
    super.setMap(map);
    if (map) {
      // Add the legend element to the map's target container
      map.getTargetElement().appendChild(this.legendElement);
      // Load layers only after the control is added to the map
      if (!this.layersLoaded) {
        this.loadLayers();
        this.layersLoaded = true;
      }
    }
  }

  refreshLayers() {
    for (const layerName in this.mapLayers) {
      const layer = this.mapLayers[layerName];
      if (layer && layer.getVisible()) {
        const source = layer.getSource();
        if (source instanceof TileWMS) {
          source.updateParams({'_time': Date.now()});
        }
      }
    }
  }
}
