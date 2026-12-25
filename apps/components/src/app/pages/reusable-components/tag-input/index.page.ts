import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TagInput } from './tag-input';

@Component({
  selector: 'app-tag-input-example',
  imports: [TagInput, FormsModule],
  template: `
    <app-tag-input [(ngModel)]="tags" placeholder="Add a tag" />
  `,
})
export default class App {
  readonly tags = signal<string[]>(['Angular', 'Signals']);
}
