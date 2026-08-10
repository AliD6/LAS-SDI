import { Control } from 'ol/control';
import { hideSidebarParcelDetails } from '../utils/sidebar.js';

export class IdentifyControl extends Control {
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
    this.otherControls = [];

    button.addEventListener('click', () => {
      this.active = !this.active;
      button.style.backgroundColor = this.active ? 'lightblue' : '';
      button.classList.toggle('active', this.active);

      if (this.active) {
        this.otherControls.forEach(control => control.deactivate());
      }

      this.dispatchEvent({
        type: 'change:active',
        active: this.active
      });
    });
  }

  setOtherControls(controls) {
    this.otherControls = controls;
  }

  deactivate() {
    if (this.active) {
      this.active = false;
      const button = this.element.querySelector('button');
      button.style.backgroundColor = '';
      button.classList.remove('active');
      this.dispatchEvent({
        type: 'change:active',
        active: this.active
      });
      hideSidebarParcelDetails(); // Ensure sidebar is closed when deactivated
    }
  }
}