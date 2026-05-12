import { NextRequest, NextResponse } from 'next/server';
import { analyzeNetwork } from '@/lib/gap-analyzer';
import { inferDepartment } from '@/lib/seniority';
import type { ClassifiedConnection, TargetCompany } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as {
      connections: ClassifiedConnection[];
      targetCompanies: TargetCompany[];
    };

    if (!Array.isArray(body.connections) || !Array.isArray(body.targetCompanies)) {
      return NextResponse.json(
        { error: 'connections and targetCompanies arrays are required.' },
        { status: 400 }
      );
    }

    // Re-hydrate Date strings back into Date objects (JSON serialization loses the prototype)
    const connections: ClassifiedConnection[] = body.connections.map(c => ({
      ...c,
      connectedOn: c.connectedOn ? new Date(c.connectedOn as unknown as string) : null,
    }));

    // Attach inferred department to each target role
    const targets: TargetCompany[] = body.targetCompanies.map(t => ({
      ...t,
      inferredDepartment: inferDepartment(t.role) ?? undefined,
    }));

    const analysis = analyzeNetwork(connections, targets);
    return NextResponse.json(analysis);
  } catch (err) {
    console.error('[analyze]', err);
    return NextResponse.json({ error: 'Gap analysis failed.' }, { status: 500 });
  }
}
