import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ApiService } from '../../services/api.service';

interface Source {
  filename: string;
  chunk_text: string;
  score: number;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
}

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatInputModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="chat-container">
      <div class="main-chat">
        <mat-card class="chat-box">
           <div class="messages-area">
             <div *ngFor="let msg of messages" class="message-bubble" [ngClass]="msg.role">
               <strong>{{ msg.role === 'user' ? 'You' : 'Resume Chatbot' }}</strong>
               <p>{{ msg.content }}</p>
               
               <div *ngIf="msg.sources && msg.sources.length" class="inline-sources">
                 <small>Sources:</small>
                 <ul>
                    <li *ngFor="let s of msg.sources" class="source-chip" (click)="selectedSource = s">
                      {{ s.filename }} ({{ s.score | number:'1.2-2' }})
                    </li>
                 </ul>
               </div>
             </div>
             
             <div *ngIf="loading" class="loading-bubble">
               <mat-spinner diameter="24"></mat-spinner> Parsing docs...
             </div>
           </div>
           
           <div class="input-area">
             <mat-form-field appearance="outline" class="full-width">
               <mat-label>Ask a question about your resume...</mat-label>
               <input matInput [(ngModel)]="query" (keyup.enter)="sendMessage()">
               <button mat-icon-button matSuffix (click)="sendMessage()" [disabled]="!query || loading">
                 <mat-icon>send</mat-icon>
               </button>
             </mat-form-field>
           </div>
        </mat-card>
      </div>

      <div class="sources-panel" *ngIf="selectedSource">
         <mat-card class="source-detail">
            <mat-card-header>
              <mat-card-title>Source Detail</mat-card-title>
              <button mat-icon-button (click)="selectedSource = null"><mat-icon>close</mat-icon></button>
            </mat-card-header>
            <mat-card-content>
              <h4>{{ selectedSource.filename }}</h4>
              <p class="score">Relevance Score: {{ selectedSource.score }}</p>
              <div class="chunk-content">
                {{ selectedSource.chunk_text }}
              </div>
            </mat-card-content>
         </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .chat-container { display: flex; height: calc(100vh - 100px); gap: 1rem; }
    .main-chat { flex: 1; display: flex; flex-direction: column; }
    .chat-box { flex: 1; display: flex; flex-direction: column; height: 100%; border-radius: 8px; }
    .messages-area { flex: 1; overflow-y: auto; padding: 1rem; background: #f5f5f5; }
    .input-area { padding: 1rem; background: white; border-top: 1px solid #eee; }
    .full-width { width: 100%; }
    
    .message-bubble { margin-bottom: 1rem; padding: 10px; border-radius: 8px; max-width: 80%; }
    .message-bubble.user { background: #e3f2fd; align-self: flex-end; margin-left: auto; }
    .message-bubble.assistant { background: white; border: 1px solid #e0e0e0; align-self: flex-start; }
    
    .source-chip { display: inline-block; background: #e0e0e0; padding: 2px 8px; border-radius: 12px; font-size: 0.8rem; margin-right: 5px; cursor: pointer; }
    .source-chip:hover { background: #bdbdbd; }
    
    .sources-panel { width: 300px; border-left: 1px solid #ddd; }
    .source-detail { height: 100%; }
    .chunk-content { background: #f9f9f9; padding: 10px; font-family: monospace; white-space: pre-wrap; margin-top: 10px; }
    .loading-bubble { display: flex; gap: 10px; align-items: center; padding: 10px; color: #666; }
  `]
})
export class ChatComponent {
  query = '';
  messages: Message[] = [];
  loading = false;
  selectedSource: Source | null = null;
  
  constructor(private api: ApiService) {}

  sendMessage() {
    if (!this.query.trim()) return;
    
    const userMsg: Message = { role: 'user', content: this.query };
    this.messages.push(userMsg);
    this.loading = true;
    const q = this.query;
    this.query = '';

    this.api.chat(q).subscribe({
      next: (res) => {
        this.loading = false;
        this.messages.push({
          role: 'assistant',
          content: res.answer,
          sources: res.sources
        });
      },
      error: (err) => {
        this.loading = false;
        this.messages.push({ role: 'assistant', content: 'Error: ' + err.message });
      }
    });
  }
}
