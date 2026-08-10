import { Control } from 'ol/control';
import { toggleMetadataSidebar } from '../utils/metadataSidebar.js';

export class MetadataControl extends Control {
  constructor(opt_options) {
    const options = opt_options || {};

    const button = document.createElement('button');
    button.innerHTML = '📜';
    button.title = 'Show Metadata';

    const element = document.createElement('div');
    element.className = 'ol-unselectable ol-control metadata-control';
    element.style.top = options.top || '50px';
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
    this.otherControls = [];

    button.addEventListener('click', this.handleClick.bind(this));
  }

  setOtherControls(controls) {
    this.otherControls = controls;
  }

  handleClick() {
    this.active = !this.active;
    const button = this.element.querySelector('button');
    button.style.backgroundColor = this.active ? 'lightblue' : '';

    this.otherControls.forEach(control => control.deactivate());
    toggleMetadataSidebar(this.active);
  }

  deactivate() {
    if (this.active) {
      this.active = false;
      this.element.querySelector('button').style.backgroundColor = '';
      toggleMetadataSidebar(false);
    }
  }
}