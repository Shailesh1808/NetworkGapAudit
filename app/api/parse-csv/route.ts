import { NextRequest, NextResponse } from 'next/server';
import { parseLinkedInCSV } from '@/lib/csv-parser';

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded.' }, { status: 400 });
    }

    const text = await file.text();

    if (!text.trim()) {
      return NextResponse.json({ error: 'Uploaded file is empty.' }, { status: 400 });
    }

    const result = parseLinkedInCSV(text);

    if (result.connections.length === 0) {
      return NextResponse.json(
        {
          error:
            'Could not parse any connections from the CSV. Make sure you exported from LinkedIn (Settings → Data Privacy → Get a copy of your data → Connections).',
          parseIssues: result.parseIssues,
        },
        { status: 422 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error('[parse-csv]', err);
    return NextResponse.json({ error: 'Failed to parse CSV.' }, { status: 500 });
  }
}
