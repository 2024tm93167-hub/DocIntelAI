import { Injectable, computed, signal } from '@angular/core';
import {
  EmailAuthProvider,
  User,
  createUserWithEmailAndPassword,
  linkWithCredential,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';

import { getFirebaseAuth } from '../firebase/firebase.config';

/**
 * Wraps the Firebase Authentication client SDK. This is the ONLY place in the
 * frontend allowed to talk to Firebase directly (application data always goes
 * through the FastAPI backend).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = getFirebaseAuth();
  private readonly currentUserSignal = signal<User | null>(null);
  private resolveReady!: () => void;

  /** Resolves once Firebase has reported the initial auth state (used by guards). */
  readonly ready: Promise<void> = new Promise((resolve) => {
    this.resolveReady = resolve;
  });

  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUserSignal() !== null);
  readonly isAnonymous = computed(() => this.currentUserSignal()?.isAnonymous ?? false);

  constructor() {
    let firstEmission = true;
    onAuthStateChanged(this.auth, (user) => {
      this.currentUserSignal.set(user);
      if (firstEmission) {
        firstEmission = false;
        this.resolveReady();
      }
    });
  }

  async register(name: string, email: string, password: string): Promise<void> {
    const credential = await createUserWithEmailAndPassword(this.auth, email, password);
    if (name) {
      await updateProfile(credential.user, { displayName: name });
    }
  }

  async login(email: string, password: string): Promise<void> {
    await signInWithEmailAndPassword(this.auth, email, password);
  }

  /** Signs in without credentials so guests can use the app; docs stay under the anonymous UID. */
  async continueAsGuest(): Promise<void> {
    await signInAnonymously(this.auth);
  }

  /**
   * Upgrades an anonymous guest to a permanent email/password account while
   * keeping the same UID, so all guest documents remain accessible.
   */
  async linkAccount(name: string, email: string, password: string): Promise<void> {
    const user = this.auth.currentUser;
    if (!user) {
      throw new Error('No signed-in user');
    }
    const credential = EmailAuthProvider.credential(email, password);
    await linkWithCredential(user, credential);
    if (name) {
      await updateProfile(user, { displayName: name });
    }
  }

  async logout(): Promise<void> {
    await signOut(this.auth);
  }

  async getIdToken(forceRefresh = false): Promise<string | null> {
    const user = this.auth.currentUser;
    if (!user) {
      return null;
    }
    return user.getIdToken(forceRefresh);
  }
}
