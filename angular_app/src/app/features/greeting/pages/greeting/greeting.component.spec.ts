import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { GreetingComponent } from './greeting.component';

describe('GreetingComponent', () => {
  let fixture: ComponentFixture<GreetingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GreetingComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(GreetingComponent);
    fixture.detectChanges();
  });

  it('renders the migrated layout', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.site-header h2')?.textContent).toContain(
      'Java 8 + Facelets',
    );
    expect(el.querySelector('label')?.textContent).toContain('Your name:');
    expect(el.querySelector('.site-footer')?.textContent).toContain(
      'Facelets example',
    );
  });

  it('lists the technologies from the bean', () => {
    const items = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('ul li'),
    ).map((li) => li.textContent?.trim());
    expect(items).toEqual(['Java 8', 'JSF 2.2', 'Facelets']);
  });

  it('shows the greeting message after submit', () => {
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('#name') as HTMLInputElement;
    input.value = 'Devin';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = el.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const message = (fixture.nativeElement as HTMLElement).querySelector(
      '.message',
    );
    expect(message?.textContent).toContain('Hello, Devin!');
  });
});
