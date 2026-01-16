import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatIconModule } from '@angular/material/icon';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-ingest',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatCardModule, MatProgressBarModule, MatIconModule],
  template: `
    <mat-card class="upload-card">
      <mat-card-header>
        <mat-card-title>Upload Resume</mat-card-title>
        <mat-card-subtitle>Upload PDF, TXT, or MD resume files</mat-card-subtitle>
      </mat-card-header>
      <mat-card-content>
        <div class="drop-zone" (drop)="onDrop($event)" (dragover)="onDragOver($event)">
          <mat-icon class="large-icon">cloud_upload</mat-icon>
          <p>Drag & Drop files here or click to select</p>
          <input type="file" multiple (change)="onFileSelected($event)" class="file-input">
        </div>
        
        <div *ngIf="files.length > 0" class="file-list">
          <p>Selected files: {{ files.length }}</p>
          <ul>
            <li *ngFor="let f of files">{{ f.name }}</li>
          </ul>
        </div>

        <div *ngIf="loading" class="progress">
           <mat-progress-bar mode="indeterminate"></mat-progress-bar>
        </div>
        
        <div *ngIf="message" class="message" [class.error]="isError">
          {{ message }}
        </div>
      </mat-card-content>
      <mat-card-actions>
        <button mat-raised-button color="primary" (click)="upload()" [disabled]="files.length === 0 || loading">
          Start Ingestion
        </button>
      </mat-card-actions>
    </mat-card>
  `,
  styles: [`
    .upload-card { max-width: 600px; margin: 2rem auto; }
    .drop-zone { border: 2px dashed #ccc; padding: 2rem; text-align: center; position: relative; margin-top: 1rem; cursor: pointer; }
    .drop-zone:hover { background-color: #f9f9f9; }
    .large-icon { font-size: 48px; width: 48px; height: 48px; margin-bottom: 10px; color: #666; }
    .file-input { position: absolute; top:0; left:0; width:100%; height:100%; opacity:0; cursor: pointer; }
    .file-list { margin: 1rem 0; text-align: left; }
    .message { margin-top: 1rem; padding: 10px; border-radius: 4px; background: #e8f5e9; color: #2e7d32; }
    .message.error { background: #ffebee; color: #c62828; }
    .progress { margin-top: 1rem; }
  `]
})
export class IngestComponent {
  files: File[] = [];
  loading = false;
  message = '';
  isError = false;

  constructor(private api: ApiService) {}

  onFileSelected(event: any) {
    if (event.target.files) {
      this.files = Array.from(event.target.files);
    }
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    if (event.dataTransfer?.files) {
      this.files = Array.from(event.dataTransfer.files);
    }
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
  }

  upload() {
    this.loading = true;
    this.message = '';
    this.isError = false;
    
    this.api.ingest(this.files).subscribe({
      next: (res) => {
        this.loading = false;
        this.message = res.message;
        this.files = [];
      },
      error: (err) => {
        this.loading = false;
        this.isError = true;
        this.message = err.error?.detail || 'Upload failed';
      }
    });
  }
}
