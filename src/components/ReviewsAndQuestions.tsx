"use client";

import { useEffect, useState } from "react";
import { getAuthHeaders } from "@/lib/clientSession";
import styles from "./ReviewsAndQuestions.module.css";

type ReviewItem = {
  id: number;
  reviewer_name: string;
  rating: number;
  title: string;
  body: string;
  server_created_on: string;
};

type QuestionItem = {
  id: number;
  asker_name: string;
  question: string;
  answer: string;
  server_created_on: string;
};

type Props = {
  slug: string;
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function ReviewsAndQuestions({ slug }: Props) {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [reviewCount, setReviewCount] = useState(0);
  const [avgRating, setAvgRating] = useState(0);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [questionCount, setQuestionCount] = useState(0);

  const [activeForm, setActiveForm] = useState<"none" | "review" | "question">("none");
  const [activeTab, setActiveTab] = useState<"reviews" | "questions">("reviews");

  const [rating, setRating] = useState(5);
  const [revTitle, setRevTitle] = useState("");
  const [revBody, setRevBody] = useState("");
  const [revName, setRevName] = useState("");
  const [revEmail, setRevEmail] = useState("");

  const [qText, setQText] = useState("");
  const [qName, setQName] = useState("");
  const [qEmail, setQEmail] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void Promise.all([
      fetch(`/api/products/${encodeURIComponent(slug)}/reviews`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch(`/api/products/${encodeURIComponent(slug)}/questions`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]).then(([revData, qData]) => {
      if (!active) return;
      if (revData && Array.isArray(revData.reviews)) {
        setReviews(revData.reviews as ReviewItem[]);
        setReviewCount(Number(revData.review_count ?? revData.reviews.length));
        setAvgRating(Number(revData.average_rating ?? 0));
      }
      if (qData && Array.isArray(qData.questions)) {
        setQuestions(qData.questions as QuestionItem[]);
        setQuestionCount(Number(qData.question_count ?? qData.questions.length));
      }
    });
    return () => {
      active = false;
    };
  }, [slug]);

  const handleSubmitReview = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!revName.trim() || !revBody.trim()) {
      setFormError("Please enter your name and review.");
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(slug)}/reviews`, {
        method: "POST",
        headers: { ...getAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewer_name: revName.trim(),
          email: revEmail.trim(),
          rating,
          title: revTitle.trim(),
          body: revBody.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(typeof data?.detail === "string" ? data.detail : "Unable to submit review.");
      }
      const created = data as ReviewItem;
      const nextReviews = [created, ...reviews];
      setReviews(nextReviews);
      setReviewCount(nextReviews.length);
      const sum = nextReviews.reduce((acc, r) => acc + r.rating, 0);
      setAvgRating(Math.round((sum / nextReviews.length) * 10) / 10);
      setRevTitle("");
      setRevBody("");
      setActiveForm("none");
      setActiveTab("reviews");
      setSuccessMsg("Thanks! Your review has been published.");
      window.setTimeout(() => setSuccessMsg(""), 3000);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to submit review.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitQuestion = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!qName.trim() || !qText.trim()) {
      setFormError("Please enter your name and question.");
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(slug)}/questions`, {
        method: "POST",
        headers: { ...getAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          asker_name: qName.trim(),
          email: qEmail.trim(),
          question: qText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(typeof data?.detail === "string" ? data.detail : "Unable to submit question.");
      }
      const created = data as QuestionItem;
      const nextQuestions = [created, ...questions];
      setQuestions(nextQuestions);
      setQuestionCount(nextQuestions.length);
      setQText("");
      setActiveForm("none");
      setActiveTab("questions");
      setSuccessMsg("Thanks! Your question has been posted.");
      window.setTimeout(() => setSuccessMsg(""), 3000);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Unable to submit question.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className={styles.section} aria-labelledby="customer-reviews-heading">
      <h2 id="customer-reviews-heading" className={styles.heading}>
        Customer Reviews
      </h2>

      <div className={styles.summaryCard}>
        <div className={styles.summaryLeft}>
          <div className={styles.avgRow}>
            <span className={styles.stars} aria-label={`${avgRating} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((star) => (
                <span key={star} className={star <= Math.round(avgRating) ? styles.starFilled : styles.starEmpty}>
                  {star <= Math.round(avgRating) ? "★" : "☆"}
                </span>
              ))}
            </span>
            {reviewCount > 0 && <span className={styles.avgScore}>{avgRating.toFixed(1)}</span>}
          </div>
          <p className={styles.summaryText}>
            {reviewCount > 0
              ? `Based on ${reviewCount} review${reviewCount === 1 ? "" : "s"}`
              : "Be the first to write a review"}
          </p>
        </div>

        <div className={styles.actionBtns}>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => {
              setFormError("");
              setActiveForm((v) => (v === "review" ? "none" : "review"));
            }}
          >
            Write a review
          </button>
          <button
            type="button"
            className={styles.outlineBtn}
            onClick={() => {
              setFormError("");
              setActiveForm((v) => (v === "question" ? "none" : "question"));
            }}
          >
            Ask a question
          </button>
        </div>
      </div>

      {successMsg && <p className={styles.successMsg} role="status">{successMsg}</p>}

      {activeForm === "review" && (
        <form className={styles.formCard} onSubmit={(e) => void handleSubmitReview(e)}>
          <h3>Write a review</h3>
          <div className={styles.ratingPicker}>
            <span className={styles.ratingLabel}>Rating</span>
            <div className={styles.starBtnRow} role="group" aria-label="Select rating">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={`${styles.starPickBtn} ${star <= rating ? styles.starPickActive : ""}`}
                  aria-label={`${star} star${star > 1 ? "s" : ""}`}
                  onClick={() => setRating(star)}
                >
                  {star <= rating ? "★" : "☆"}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor="review-title">Review Title</label>
            <input
              id="review-title"
              value={revTitle}
              onChange={(e) => setRevTitle(e.target.value)}
              placeholder="Give your review a title"
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="review-body">Review *</label>
            <textarea
              id="review-body"
              value={revBody}
              onChange={(e) => setRevBody(e.target.value)}
              placeholder="Share details about fit, fabric, and quality"
            />
          </div>

          <div className={styles.fieldGrid}>
            <div className={styles.field}>
              <label htmlFor="review-name">Your Name *</label>
              <input
                id="review-name"
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                placeholder="Enter your name"
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="review-email">Email (optional)</label>
              <input
                id="review-email"
                type="email"
                value={revEmail}
                onChange={(e) => setRevEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
          </div>

          {formError && <p className={styles.errorMsg} role="alert">{formError}</p>}

          <div className={styles.formActions}>
            <button type="submit" className={styles.primaryBtn} disabled={submitting}>
              {submitting ? "Submitting…" : "Submit Review"}
            </button>
            <button type="button" className={styles.outlineBtn} onClick={() => setActiveForm("none")}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {activeForm === "question" && (
        <form className={styles.formCard} onSubmit={(e) => void handleSubmitQuestion(e)}>
          <h3>Ask a question</h3>

          <div className={styles.field}>
            <label htmlFor="ask-question">Question *</label>
            <textarea
              id="ask-question"
              value={qText}
              onChange={(e) => setQText(e.target.value)}
              placeholder="Ask about sizing, fabric, wash care, or delivery"
            />
          </div>

          <div className={styles.fieldGrid}>
            <div className={styles.field}>
              <label htmlFor="ask-name">Your Name *</label>
              <input
                id="ask-name"
                value={qName}
                onChange={(e) => setQName(e.target.value)}
                placeholder="Enter your name"
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="ask-email">Email (optional)</label>
              <input
                id="ask-email"
                type="email"
                value={qEmail}
                onChange={(e) => setQEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
          </div>

          {formError && <p className={styles.errorMsg} role="alert">{formError}</p>}

          <div className={styles.formActions}>
            <button type="submit" className={styles.primaryBtn} disabled={submitting}>
              {submitting ? "Submitting…" : "Submit Question"}
            </button>
            <button type="button" className={styles.outlineBtn} onClick={() => setActiveForm("none")}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {(reviewCount > 0 || questionCount > 0) && (
        <>
          <div className={styles.tabs} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "reviews"}
              className={`${styles.tabBtn} ${activeTab === "reviews" ? styles.tabActive : ""}`}
              onClick={() => setActiveTab("reviews")}
            >
              Reviews ({reviewCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "questions"}
              className={`${styles.tabBtn} ${activeTab === "questions" ? styles.tabActive : ""}`}
              onClick={() => setActiveTab("questions")}
            >
              Questions ({questionCount})
            </button>
          </div>

          {activeTab === "reviews" ? (
            reviews.length > 0 ? (
              <div className={styles.list}>
                {reviews.map((item) => (
                  <article key={item.id} className={styles.entryCard}>
                    <div className={styles.entryHead}>
                      <span className={styles.entryAuthor}>{item.reviewer_name}</span>
                      <span className={styles.entryDate}>{formatDate(item.server_created_on)}</span>
                    </div>
                    <div className={styles.stars} style={{ fontSize: 15 }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <span key={star} className={star <= item.rating ? styles.starFilled : styles.starEmpty}>
                          ★
                        </span>
                      ))}
                    </div>
                    {item.title && <p className={styles.entryTitle}>{item.title}</p>}
                    <p className={styles.entryBody}>{item.body}</p>
                  </article>
                ))}
              </div>
            ) : (
              <p className={styles.emptyNote}>No reviews yet.</p>
            )
          ) : questions.length > 0 ? (
            <div className={styles.list}>
              {questions.map((item) => (
                <article key={item.id} className={styles.entryCard}>
                  <div className={styles.entryHead}>
                    <span className={styles.entryAuthor}>Q: {item.question}</span>
                    <span className={styles.entryDate}>{formatDate(item.server_created_on)}</span>
                  </div>
                  <p className={styles.entryBody}>Asked by {item.asker_name}</p>
                  {item.answer && (
                    <div className={styles.answerBox}>
                      <strong>PACIFIC.:</strong> {item.answer}
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <p className={styles.emptyNote}>No questions yet.</p>
          )}
        </>
      )}
    </section>
  );
}
