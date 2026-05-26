// ─── Serviço de Autenticação Firebase ────────────────────────────────────────
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  type User as FirebaseUser,
} from 'firebase/auth'
import { auth } from '../lib/firebase'

// ── Mapeamento de erros Firebase → mensagens amigáveis ────────────────────────
function mapFirebaseError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? ''
  const messages: Record<string, string> = {
    'auth/user-not-found':       'E-mail não encontrado.',
    'auth/wrong-password':       'Senha incorreta.',
    'auth/invalid-credential':   'E-mail ou senha inválidos.',
    'auth/invalid-email':        'E-mail inválido.',
    'auth/user-disabled':        'Conta desativada. Entre em contato com o suporte.',
    'auth/too-many-requests':    'Muitas tentativas. Aguarde alguns minutos.',
    'auth/email-already-in-use': 'Este e-mail já está cadastrado.',
    'auth/weak-password':        'A senha deve ter pelo menos 6 caracteres.',
    'auth/network-request-failed': 'Erro de conexão. Verifique sua internet.',
    'auth/requires-recent-login': 'Por segurança, faça login novamente antes desta operação.',
  }
  return messages[code] ?? 'Erro inesperado. Tente novamente.'
}

// ── Operações ─────────────────────────────────────────────────────────────────

export async function signIn(
  email: string,
  password: string
): Promise<{ uid: string; error?: never } | { uid?: never; error: string }> {
  try {
    const credential = await signInWithEmailAndPassword(auth, email, password)
    return { uid: credential.user.uid }
  } catch (err) {
    return { error: mapFirebaseError(err) }
  }
}

export async function createAuthUser(
  email: string,
  password: string
): Promise<{ uid: string; error?: never } | { uid?: never; error: string }> {
  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password)
    return { uid: credential.user.uid }
  } catch (err) {
    return { error: mapFirebaseError(err) }
  }
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(auth)
}

export async function sendPasswordReset(email: string): Promise<{ error?: string }> {
  try {
    await sendPasswordResetEmail(auth, email)
    return {}
  } catch (err) {
    return { error: mapFirebaseError(err) }
  }
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<{ error?: string }> {
  const user: FirebaseUser | null = auth.currentUser
  if (!user || !user.email) return { error: 'Usuário não autenticado.' }

  try {
    const credential = EmailAuthProvider.credential(user.email, currentPassword)
    await reauthenticateWithCredential(user, credential)
    await updatePassword(user, newPassword)
    return {}
  } catch (err) {
    return { error: mapFirebaseError(err) }
  }
}

export function getCurrentFirebaseUser(): FirebaseUser | null {
  return auth.currentUser
}
