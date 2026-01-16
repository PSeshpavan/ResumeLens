import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-match-jd',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatProgressBarModule, MatChipsModule, MatIconModule],
  template: `
    <div class="match-container">
      <mat-card class="input-card">
        <mat-card-header>
          <mat-card-title>Job Description Match</mat-card-title>
          <mat-card-subtitle>Paste a JD to analyze fit and tailor your resume</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Target Role (Optional)</mat-label>
            <input matInput [(ngModel)]="targetRole" placeholder="e.g. Senior Python Developer">
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Job Description</mat-label>
            <textarea matInput [(ngModel)]="jobDescription" rows="10" placeholder="Paste job description here..."></textarea>
          </mat-form-field>
        </mat-card-content>
        <mat-card-actions align="end">
          <button mat-raised-button color="primary" (click)="analyzeMatch()" [disabled]="!jobDescription || loading">
            Analyze Match
          </button>
        </mat-card-actions>
        <mat-progress-bar mode="indeterminate" *ngIf="loading"></mat-progress-bar>
      </mat-card>

      <div *ngIf="results" class="results-area">
         <!-- Score Card -->
         <mat-card class="result-card score-card">
            <h2>Match Score</h2>
            <div class="score-circle" [class.high]="results.match_score > 70" [class.med]="results.match_score > 40 && results.match_score <= 70" [class.low]="results.match_score <= 40">
              {{ results.match_score }}%
            </div>
         </mat-card>

         <!-- Skills Analysis -->
         <div class="skills-grid">
           <mat-card class="result-card">
             <h3>✅ Matched Skills</h3>
             <mat-chip-listbox>
               <mat-chip *ngFor="let skill of results.matched_skills" color="accent" selected>{{ skill }}</mat-chip>
             </mat-chip-listbox>
             <p *ngIf="results.matched_skills.length === 0" class="empty-state">No direct skill matches found.</p>
           </mat-card>

           <mat-card class="result-card">
             <h3>❌ Missing / Unmatched</h3>
             <mat-chip-listbox>
               <mat-chip *ngFor="let skill of results.missing_skills" color="warn" selected>{{ skill }}</mat-chip>
             </mat-chip-listbox>
           </mat-card>
         </div>

         <!-- Tailored Content -->
         <mat-card class="result-card">
           <h3>✨ Tailored Summary</h3>
           <p class="summary-text">{{ results.tailored_summary }}</p>
         </mat-card>

         <mat-card class="result-card">
           <h3>🎯 Suggested Bullets</h3>
           <ul class="bullets-list">
             <li *ngFor="let bullet of results.tailored_bullets">{{ bullet }}</li>
           </ul>
         </mat-card>
         
         <!-- Sources -->
         <div *ngIf="results.sources && results.sources.length" class="sources-section">
             <small>Based on resume sections:</small>
             <span *ngFor="let src of results.sources" class="source-tag">
                {{ src.filename }} ({{ src.score | number:'1.2-2' }})
             </span>
         </div>
      </div>
    </div>
  `,
  styles: [`
    .match-container { padding: 20px; max-width: 900px; margin: 0 auto; }
    .input-card { margin-bottom: 2rem; }
    .full-width { width: 100%; margin-bottom: 1rem; }
    .results-area { animation: fadeIn 0.5s ease-in; }
    
    .score-card { text-align: center; padding: 2rem; margin-bottom: 1rem; display: flex; flex-direction: column; align-items: center; }
    .score-circle { width: 100px; height: 100px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 2.5rem; font-weight: bold; color: white; }
    .high { background-color: #4caf50; }
    .med { background-color: #ff9800; }
    .low { background-color: #f44336; }

    .skills-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1rem; }
    .result-card { margin-bottom: 1rem; padding: 16px; }
    .empty-state { color: #888; font-style: italic; }
    
    .summary-text { font-size: 1.1rem; line-height: 1.6; }
    .bullets-list li { margin-bottom: 0.5rem; padding-left: 10px; }
    
    .sources-section { margin-top: 1rem; color: #666; font-size: 0.9rem; }
    .source-tag { background: #eee; padding: 2px 6px; border-radius: 4px; margin-right: 5px; }

    @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
  `]
})
export class MatchJDComponent {
  jobDescription = '';
  targetRole = '';
  loading = false;
  results: any = null;

  constructor(private api: ApiService) {}

  analyzeMatch() {
    this.loading = true;
    this.results = null;
    this.api.matchJD(this.jobDescription, this.targetRole).subscribe({
      next: (res) => {
        this.loading = false;
        this.results = res;
      },
      error: (err) => {
        this.loading = false;
        alert('Analysis failed: ' + (err.error?.detail || err.message));
      }
    });
  }
}
