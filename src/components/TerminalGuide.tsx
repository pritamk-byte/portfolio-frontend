'use client';
import { Terminal } from 'lucide-react';

export default function TerminalGuide() {
  return (
    <div className="w-full h-full bg-os-window text-os-text font-mono text-sm overflow-y-auto mac-scrollbar p-6 md:p-8">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-8 border-b border-os-border pb-4">
          <Terminal className="text-emerald-500" size={24} />
          <h1 className="text-xl font-bold">Terminal Command Reference</h1>
        </div>

        <div className="space-y-6">
          <p className="opacity-75">
            Welcome to Pritam_OS. Both the standalone Terminal app and VS Code integrated console support portfolio inspection, virtual filesystem commands, a sandboxed JavaScript evaluator, and interactive games.
          </p>

          <section>
            <h2 className="text-amber-400 font-bold mb-3 border-b border-os-border pb-1">System Shortcuts</h2>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li><code className="text-blue-400 font-bold">Cmd + K</code> or <code className="text-blue-400 font-bold">Ctrl + K</code> <span className="opacity-65">- Launch global Spotlight Search</span></li>
              <li><code className="text-blue-400 font-bold">Esc</code> <span className="opacity-65">- Dismiss Spotlight, Launchpad, menus, or active modals</span></li>
              <li><code className="text-blue-400 font-bold">ArrowUp / ArrowDown</code> <span className="opacity-65">- Navigate command history in Terminal &amp; VS Code</span></li>
              <li><code className="text-blue-400 font-bold">Tab</code> <span className="opacity-65">- Autocomplete commands &amp; filenames</span></li>
            </ul>
          </section>

          <section>
            <h2 className="text-emerald-400 font-bold mb-3 border-b border-os-border pb-1">Portfolio &amp; Files</h2>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li><code className="text-blue-400 font-bold">whoami</code> <span className="opacity-65">- View developer identity and role</span></li>
              <li><code className="text-blue-400 font-bold">projects</code> <span className="opacity-65">- List deployed architectures and tech stacks</span></li>
              <li><code className="text-blue-400 font-bold">skills</code> <span className="opacity-65">- Display technical stack and proficiencies</span></li>
              <li><code className="text-blue-400 font-bold">ls</code> / <code className="text-blue-400 font-bold">cat &lt;filename&gt;</code> <span className="opacity-65">- Inspect about.js, projects.json, skills.md, contact.sh</span></li>
              <li><code className="text-blue-400 font-bold">node &lt;expr&gt;</code> <span className="opacity-65">- Execute JS expressions (e.g., node portfolio.projects.length)</span></li>
            </ul>
          </section>

          <section>
            <h2 className="text-emerald-400 font-bold mb-3 border-b border-os-border pb-1">System &amp; Themes</h2>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li><code className="text-blue-400 font-bold">open &lt;app&gt;</code> <span className="opacity-65">- Launch apps (vscode, notes, calc, settings, activity, mail, resume)</span></li>
              <li><code className="text-blue-400 font-bold">theme &lt;name&gt;</code> <span className="opacity-65">- Switch Terminal theme (homebrew, pro, dracula)</span></li>
              <li><code className="text-blue-400 font-bold">neofetch</code> / <code className="text-blue-400 font-bold">date</code> / <code className="text-blue-400 font-bold">cal</code> <span className="opacity-65">- System summary, date, calendar</span></li>
              <li><code className="text-blue-400 font-bold">clear</code> <span className="opacity-65">- Clear terminal output</span></li>
            </ul>
          </section>

          <section>
            <h2 className="text-orange-400 font-bold mb-3 border-b border-os-border pb-1">Mini-Games (Interactive)</h2>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li><code className="text-blue-400 font-bold">play breach</code> <span className="opacity-65">- Number guessing firewall hack</span></li>
              <li><code className="text-blue-400 font-bold">play trace</code> <span className="opacity-65">- Mastermind logic puzzle</span></li>
              <li><code className="text-blue-400 font-bold">play decrypt</code> <span className="opacity-65">- Word unscramble challenge</span></li>
              <li><code className="text-blue-400 font-bold">play bypass</code> <span className="opacity-65">- Binary translation minigame</span></li>
              <li><code className="text-blue-400 font-bold">play riddle</code> <span className="opacity-65">- Sphinx logic riddle</span></li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
