import { TestBed } from '@angular/core/testing';
import { GreetingStore } from './greeting.store';

describe('GreetingStore', () => {
  let store: GreetingStore;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [GreetingStore] });
    store = TestBed.inject(GreetingStore);
  });

  it('greets World when name is empty', () => {
    store.greet();
    expect(store.message()).toMatch(/^Hello, World! \(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\)$/);
  });

  it('greets with the trimmed name', () => {
    store.name.set('  Alice  ');
    store.greet();
    expect(store.message()).toContain('Hello, Alice!');
  });

  it('exposes the technologies list from the bean', () => {
    expect(store.technologies).toEqual(['Java 8', 'JSF 2.2', 'Facelets']);
  });
});
