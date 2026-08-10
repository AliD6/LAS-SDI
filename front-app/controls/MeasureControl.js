import { Control } from 'ol/control';
import Draw from 'ol/interaction/Draw.js';
import Overlay from 'ol/Overlay.js';
import { getLength } from 'ol/sphere.js';
import { unByKey } from 'ol/Observable.js';
import { Circle as CircleStyle, Fill, Stroke, Style } from 'ol/style';
import { measureSource } from '../layers/vectorLayers.js';

export class MeasureControl extends Control {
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
    this.otherControls = [];

    button.addEventListener('click', this.handleClick.bind(this), false);
  }

  setMap(map) {
    super.setMap(map);
    if (!map) {
      this.removeInteraction();
    }
  }

  setOtherControls(controls) {
    this.otherControls = controls;
  }

  handleClick() {
    this.active = !this.active;
    const button = this.element.querySelector('button');
    button.style.backgroundColor = this.active ? 'lightblue' : '';
    button.classList.toggle('active', this.active);
    if (this.active) {
      // Deactivate other controls
      this.otherControls.forEach(control => control.deactivate());
      this.addInteraction();
    } else {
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
      listener = this.sketch.getGeometry().on('change', (evt) => {
        const geom = evt.target;
        this.measureTooltipElement.innerHTML = this.formatLength(geom);
        this.measureTooltip.setPosition(geom.getLastCoordinate());
      });
    });

    const drawEnd = this.draw.on('drawend', (evt) => {
      // When drawing is finished, set a new style with the final length as text
      const finalLength = this.formatLength(evt.feature.getGeometry());

      evt.feature.setStyle(new Style({
        stroke: new Stroke({
          color: '#ffcc33', // Final color
          width: 2,
        }),
        text: new Text({
          text: finalLength,
          font: '14px Calibri,sans-serif',
          fill: new Fill({ color: '#000' }),
          stroke: new Stroke({ color: '#fff', width: 3 }),
          offsetY: -15,
        }),
      }));

      unByKey(listener);
      this.sketch = null;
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
    if (this.helpTooltip) map.removeOverlay(this.helpTooltip);


    unByKey(this.pointerMoveListener);
    this.pointerMoveListener = null;
    unByKey(this.drawListeners);
    this.drawListeners = [];

    // Remove the measure tooltip overlay and its element
    if (this.measureTooltip) map.removeOverlay(this.measureTooltip);
    if (this.measureTooltipElement) this.measureTooltipElement.remove();
    this.measureTooltipElement = null;

    measureSource.clear();
    this.sketch = null;
  }

  deactivate() {
    if (this.active) {
      this.handleClick(); // Toggles the control off
    }
  }

  handlePointerMove(evt) {
    if (evt.dragging) return;
    this.helpTooltipElement.innerHTML = this.sketch ? 'Click to continue drawing the line' : 'Click to start drawing';
    this.helpTooltip.setPosition(evt.coordinate);
    this.helpTooltipElement.classList.remove('hidden');
  }

  createHelpTooltip() {
    if (this.helpTooltipElement) this.helpTooltipElement.remove();
    this.helpTooltipElement = document.createElement('div');
    this.helpTooltipElement.className = 'ol-tooltip ol-tooltip-help hidden';
    this.helpTooltip = new Overlay({ element: this.helpTooltipElement, offset: [15, 0], positioning: 'center-left' });
    this.getMap().addOverlay(this.helpTooltip);
  }

  createMeasureTooltip() {
    // Only create if it doesn't exist
    if (this.measureTooltipElement && this.measureTooltipElement.parentNode) {
      this.measureTooltipElement.parentNode.removeChild(this.measureTooltipElement);
    }

    this.measureTooltipElement = document.createElement('div');
    this.measureTooltipElement.className = 'ol-tooltip ol-tooltip-measure measure-tooltip';
    this.measureTooltip = new Overlay({ element: this.measureTooltipElement, offset: [0, -15], positioning: 'bottom-center', stopEvent: false, insertFirst: false });
    this.getMap().addOverlay(this.measureTooltip);
  }

  formatLength(line) {
    const length = getLength(line);
    return length > 100 ? `${(length / 1000).toFixed(2)} km` : `${length.toFixed(2)} m`;
  }
}

// We need to import Text style
import { Text } from 'ol/style.js';