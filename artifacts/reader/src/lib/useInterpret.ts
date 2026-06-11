import { useMutation } from '@tanstack/react-query';

interface InterpretInput {
  paragraph: string;
  lectureTitle: string;
  lectureId: number;
}

interface InterpretResult {
  interpretation: string;
}

async function interpretParagraph(input: InterpretInput): Promise<InterpretResult> {
  const res = await fetch('/api/interpret', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error('Failed to generate interpretation');
  }
  return res.json();
}

export function useInterpret() {
  return useMutation({ mutationFn: interpretParagraph });
}
