import React from "react";
import './Blog.css';

function Blog() {
  // Static sample data to match the screenshot layout
  const posts = [
    { id: 1, date: '05 June 2025', tag: 'Award', title: 'Chambers USA 2025: 121 Kirkland Practice Areas and 294 Attorneys Ranked', cta: 'Watch Video' },
    { id: 2, date: '09 April 2025', tag: 'Award', title: 'Kirkland Earns Spot on BTI\'s 2025 “Best of the Best” Law Firms List' },
    { id: 3, date: '13 February 2025', tag: 'Award', title: 'Chambers Global 2025: 82 Kirkland Practice Areas and 145 Attorneys Ranked' },
    { id: 4, date: '11 June 2025', tag: 'Award', title: 'The Legal 500 U.S. 2025: 64 Kirkland Practice Areas and 280 Attorneys Recognized', featured: true, cta: 'Watch Video' },
    { id: 5, date: '25 June 2024', tag: 'Award', title: "Kirkland Recognized in Chambers' 2024 Crisis & Risk Management Guide" },
  ];

  return (
    <section className="blog-section">
        
     
     
       <aside className="about-left" style={{ marginLeft: "-110px" }}>
              <h2>News & Recognition</h2>
              <span className="left-underline" aria-hidden="true"></span>
        </aside> 
      <div className="blog-grid">
        
        {posts.map(post => (
          post.featured ? (
            <article key={post.id} className="blog-card blog-card--large">
              <div className="hero-overlay">
                <div className="meta">{post.date} &nbsp; - &nbsp; {post.tag}</div>
                <h3 className="hero-title">{post.title}</h3>
                {post.cta && <button className="cta">{post.cta} ►</button>}
              </div>
            </article>
          ) : (
            <article key={post.id} className="blog-card">
              <div className="meta">{post.date} &nbsp; - &nbsp; {post.tag}</div>
              <h4 className="card-title">{post.title}</h4>
              {post.cta && <button className="card-cta">{post.cta} ►</button>}
            </article>
          )
        ))}
      </div>

      <div className="more-wrap">
        <button className="more-btn">+ More</button>
      </div>
    </section>
  );
}

export default Blog;