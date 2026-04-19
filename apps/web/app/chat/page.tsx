export default function ChatEmptyState() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <div className="text-center">
        <div className="w-20 h-20 rounded-2xl bg-panel border border-panel-border flex items-center justify-center mx-auto mb-6 shadow-2xl">
           <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary"><path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z"/></svg>
        </div>
        <h2 className="text-2xl font-bold mb-2">Welcome to ChatterBox</h2>
        <p className="text-gray-400 max-w-sm mx-auto">Select a conversation from the sidebar or start a new chat to begin messaging.</p>
      </div>
    </div>
  );
}
