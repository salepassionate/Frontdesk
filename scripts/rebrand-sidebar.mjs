import fs from 'fs';

const filePath = 'src/components/dashboard/Sidebar.tsx';
let content = fs.readFileSync(filePath, 'utf8');

const oldSnippet = content.substring(
  content.indexOf('export function BrandMark'),
  content.indexOf('function NavLink')
);

const newSnippet = `export function BrandMark({ caption = '24/7 FRONTDESK PARTNER', name, logo }: { caption?: string; name?: string; logo?: string }) {
  const branded = Boolean(name || logo);
  return (
    <div className="flex min-w-0 items-center gap-3">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-ink-800 object-contain" />
      ) : (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-glow-sm border border-emerald-400/30">
          <span className="font-black text-sm tracking-tighter">አ</span>
        </span>
      )}
      <div className="min-w-0 leading-tight">
        {name ? (
          <div className="truncate text-[15px] font-bold text-white">{name}</div>
        ) : logo ? null : (
          <div className="flex items-center gap-1.5 text-[16px] font-extrabold tracking-tight text-white">
            <span>AGAR</span>
            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
              አጋር
            </span>
          </div>
        )}
        <div className="text-[10px] font-medium tracking-[0.14em] text-gray-400">
          {branded ? 'POWERED BY AGAR' : caption}
        </div>
      </div>
    </div>
  );
}\n\n`;

content = content.replace(oldSnippet, newSnippet);
fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully updated BrandMark in Sidebar.tsx');
