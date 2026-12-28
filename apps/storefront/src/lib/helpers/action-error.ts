export type ActionError = {
  message: string
}

function messageFromUnknown(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) {
    return value
  }
  if (value instanceof Error && value.message) {
    return value.message
  }
  if (!value || typeof value !== 'object') {
    return null
  }

  const record = value as Record<string, unknown>
  if (typeof record.message === 'string' && record.message.trim()) {
    return record.message
  }

  const response = record.response
  if (response && typeof response === 'object') {
    const data = (response as Record<string, unknown>).data
    if (typeof data === 'string' && data.trim()) {
      return data
    }
    if (data && typeof data === 'object') {
      const dataMessage = (data as Record<string, unknown>).message
      if (typeof dataMessage === 'string' && dataMessage.trim()) {
        return dataMessage
      }
    }
  }

  return null
}

export function serializeActionError(error: unknown): ActionError {
  return { message: messageFromUnknown(error) ?? 'Request failed' }
}
