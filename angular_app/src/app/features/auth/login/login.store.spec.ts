import { TestBed } from '@angular/core/testing';
import { LoginStore } from './login.store';
import { AUTH_SERVICE, AuthError, AuthService } from '../auth.service';

class FakeAuthService implements AuthService {
  fail = false;
  signInCalls = 0;

  signIn(_email: string, password: string): Promise<void> {
    this.signInCalls++;
    return password === 'wrong' || this.fail
      ? Promise.reject(new AuthError('invalid-credentials'))
      : Promise.resolve();
  }

  requestPasswordReset(): Promise<void> {
    return Promise.resolve();
  }
}

describe('LoginStore', () => {
  let store: LoginStore;
  let auth: FakeAuthService;

  beforeEach(() => {
    auth = new FakeAuthService();
    TestBed.configureTestingModule({
      providers: [{ provide: AUTH_SERVICE, useValue: auth }],
    });
    store = TestBed.inject(LoginStore);
  });

  it('starts in ready phase', () => {
    expect(store.phase()).toBe('ready');
  });

  it('rejects invalid email without calling the service', async () => {
    await store.submit('not-an-email', 'secret');
    expect(store.state().emailError).toBe('Enter a valid email address.');
    expect(store.state().phase).toBe('ready');
    expect(auth.signInCalls).toBe(0);
  });

  it('rejects empty password without calling the service', async () => {
    await store.submit('a@b.co', '');
    expect(store.state().passwordError).toBe('Enter your password.');
    expect(auth.signInCalls).toBe(0);
  });

  it('transitions to success on valid credentials', async () => {
    await store.submit('a@b.co', 'secret');
    expect(store.phase()).toBe('success');
    expect(auth.signInCalls).toBe(1);
  });

  it('transitions to error on AuthError', async () => {
    await store.submit('a@b.co', 'wrong');
    expect(store.phase()).toBe('error');
  });

  it('reset returns to ready and clears errors', async () => {
    await store.submit('bad', 'x');
    store.reset();
    expect(store.state()).toEqual({
      phase: 'ready',
      emailError: null,
      passwordError: null,
    });
  });
});
