export interface ContactFormDraft {
  name: string
  email: string
  message: string
}

export type ContactFormFeedback = 'sent' | 'failed'

export interface ContactFormSubmissionResult {
  feedback: ContactFormFeedback
  draft: ContactFormDraft
}

export type SendContactFn = (payload: ContactFormDraft) => Promise<{ sent: boolean }>

export async function submitContactForm(
  draft: ContactFormDraft,
  sendFn: SendContactFn,
): Promise<ContactFormSubmissionResult> {
  const snapshot: ContactFormDraft = {
    name: draft.name,
    email: draft.email,
    message: draft.message,
  }

  try {
    const response = await sendFn(snapshot)
    if (response && response.sent === true) {
      return {
        feedback: 'sent',
        draft: { name: '', email: '', message: '' },
      }
    }
  } catch {
    // Network or server error: preserve user's draft
  }

  return {
    feedback: 'failed',
    draft: snapshot,
  }
}
