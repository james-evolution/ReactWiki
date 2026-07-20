import type { RefObject } from 'react';
import type { Toast } from 'primereact/toast';

// A single Toast is mounted once in AppShell; every other component reaches it through these
// functions instead of managing its own <Toast> + ref, so every create/edit/delete operation in
// the app can report success or failure the same way without prop-drilling a ref everywhere.
let toastRef: RefObject<Toast> | null = null;

export function registerToastRef(ref: RefObject<Toast>): void {
  toastRef = ref;
}

function show(severity: 'success' | 'error', summary: string, detail?: string): void {
  toastRef?.current?.show({ severity, summary, detail, life: 4000 });
}

export function showSuccessToast(summary: string, detail?: string): void {
  show('success', summary, detail);
}

export function showErrorToast(summary: string, detail?: string): void {
  show('error', summary, detail);
}
