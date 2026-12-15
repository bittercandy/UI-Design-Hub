import { Search } from 'lucide-react';

// 注释里的 #fff 与 bg-red-500 不应被拦截
export function App() {
  return (
    <main className="bg-background text-foreground p-4 gap-2">
      <a href="#top" className="text-brand hover:bg-accent">回到顶部</a>
      <p className="text-muted-foreground">Issue #123 已关闭</p>
      <div className="bg-(--brand) rounded-lg shadow-sm h-control-md" />
      <svg><rect fill="url(#grad)" stroke="currentColor" /></svg>
      <button className="data-[state=open]:bg-accent bg-primary text-primary-foreground">
        <Search className="size-icon" />
      </button>
    </main>
  );
}
