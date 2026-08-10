import { Control } from 'ol/control';
import Draw from 'ol/interaction/Draw.js';
import { Circle as CircleStyle, Fill, Stroke, Style } from 'ol/style';

export class DrawControl extends Control {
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
    this.onDrawEnd = options.onDrawEnd; // Callback for when drawing finishes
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
    if (!map) return;

    this.draw = new Draw({
      source: this.source,
      type: this.drawType,
      geometryFunction: this.geometryFunction,
      style: new Style({
        fill: new Fill({ color: 'rgba(255, 255, 255, 0.2)' }),
        stroke: new Stroke({ color: '#3399CC', width: 2 }),
        image: new CircleStyle({ radius: 5, stroke: new Stroke({ color: '#3399CC', width: 1 }), fill: new Fill({ color: 'rgba(255, 255, 255, 0.2)' }) }),
      }),
    });

    map.addInteraction(this.draw);

    this.draw.once('drawend', (event) => {
      this.handleClick(); // Deactivate the control
      if (this.onDrawEnd) {
        this.onDrawEnd(event.feature);
      }
    });
  }

  removeInteraction() {
    const map = this.getMap();
    if (map && this.draw) {
      map.removeInteraction(this.draw);
      this.draw = null;
    }
  }

  deactivate() {
    if (this.active) {
      this.handleClick(); // Toggles the control off
    }
  }
}