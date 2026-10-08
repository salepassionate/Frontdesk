export function GET() {
  return Response.json({ error: 'Voice widgets are not implemented in this milestone.' }, { status: 501 });
}