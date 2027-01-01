import { Component, Input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-bottom-navigation',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './bottom-navigation.html',
  styles: ['.active { color: #D9A441; }'],
})
export class BottomNavigationComponent {
  @Input() fixed = true;

  readonly items = [
    { label: 'HOME', route: '/home', icon: 'home' },
    { label: 'JOURNAL', route: '/journal', icon: 'journal' },
    { label: 'CHAT', route: '/chat', icon: 'chat' },
    { label: 'INSIGHTS', route: '/insights', icon: 'insights' },
  ] as const;
}
