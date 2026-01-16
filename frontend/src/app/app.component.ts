import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, MatToolbarModule, MatButtonModule],
  template: `
    <mat-toolbar color="primary" class="navbar">
      <span>ResumeLens</span>
      <span class="spacer"></span>
      <button mat-button routerLink="/ingest" routerLinkActive="active-link">Upload Resume</button>
      <button mat-button routerLink="/chat" routerLinkActive="active-link">Chat</button>
      <button mat-button routerLink="/match-jd" routerLinkActive="active-link">Match JD</button>
    </mat-toolbar>
    <main class="content">
      <router-outlet></router-outlet>
    </main>
  `,
  styles: [`
    .spacer { flex: 1 1 auto; }
    .content { padding: 20px; max-width: 1200px; margin: 0 auto; }
    .active-link { background: rgba(255,255,255,0.1); }
  `]
})
export class AppComponent {
  title = 'ResumeLens';
}
