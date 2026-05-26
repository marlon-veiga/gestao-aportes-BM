// ─── Serviço de Documentos — Firebase Storage + Firestore ────────────────────
import {
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  type UploadTaskSnapshot,
} from 'firebase/storage'
import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
} from 'firebase/firestore'
import { storage, db } from '../lib/firebase'
import type { StoredDocument, DocumentType } from '../types'

const COLLECTION = 'documents'
const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MB

// ── Upload ────────────────────────────────────────────────────────────────────

export interface UploadDocumentParams {
  file: File
  clientId: string
  closingId?: string
  type: DocumentType
  uploadedBy: string
  uploadedByName: string
  onProgress?: (percent: number) => void
}

export async function uploadDocument(params: UploadDocumentParams): Promise<StoredDocument> {
  const { file, clientId, closingId, type, uploadedBy, uploadedByName, onProgress } = params

  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Arquivo muito grande. O tamanho máximo é 10 MB.')
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const storagePath = `documents/${clientId}/${Date.now()}_${safeName}`
  const fileRef = storageRef(storage, storagePath)
  const uploadTask = uploadBytesResumable(fileRef, file)

  // Aguarda o upload com opção de progresso
  await new Promise<void>((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot: UploadTaskSnapshot) => {
        const percent = Math.round(
          (snapshot.bytesTransferred / snapshot.totalBytes) * 100
        )
        onProgress?.(percent)
      },
      reject,
      () => resolve()
    )
  })

  const url = await getDownloadURL(fileRef)
  const now = new Date().toISOString()

  const docData: Omit<StoredDocument, 'id'> = {
    clientId,
    closingId,
    type,
    name: file.name,
    url,
    storagePath,
    sizeBytes: file.size,
    createdAt: now,
    createdBy: uploadedBy,
    createdByName: uploadedByName,
  }

  const ref = await addDoc(collection(db, COLLECTION), docData)
  return { ...docData, id: ref.id }
}

// ── Leitura ───────────────────────────────────────────────────────────────────

export async function getClientDocuments(clientId: string): Promise<StoredDocument[]> {
  const q = query(
    collection(db, COLLECTION),
    where('clientId', '==', clientId),
    orderBy('createdAt', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({
    ...(d.data() as Omit<StoredDocument, 'id'>),
    id: d.id,
  }))
}

export async function getClosingDocuments(closingId: string): Promise<StoredDocument[]> {
  const q = query(
    collection(db, COLLECTION),
    where('closingId', '==', closingId),
    orderBy('createdAt', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => ({
    ...(d.data() as Omit<StoredDocument, 'id'>),
    id: d.id,
  }))
}

// ── Exclusão ──────────────────────────────────────────────────────────────────

export async function deleteDocument(docId: string, storagePath: string): Promise<void> {
  // Remove do Storage
  try {
    await deleteObject(storageRef(storage, storagePath))
  } catch {
    // Arquivo pode já ter sido removido — continua
  }
  // Remove do Firestore
  await deleteDoc(doc(db, COLLECTION, docId))
}
