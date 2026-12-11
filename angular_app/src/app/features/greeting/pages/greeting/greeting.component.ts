import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GreetingStore } from '../../store/greeting.store';

/** Migrated from index.xhtml + WEB-INF/templates/layout.xhtml + footer.xhtml. */
@Component({
  selector: 'app-greeting',
  imports: [FormsModule],
  providers: [GreetingStore],
  templateUrl: './greeting.component.html',
  styleUrl: './greeting.component.scss',
})
export class GreetingComponent {
  protected readonly store = inject(GreetingStore);
}
