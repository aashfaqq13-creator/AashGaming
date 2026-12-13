// Settings shared by every review in this folder. No need to edit.
// The score is worked out automatically: the average of the critics' scores (out of 10).
export default {
  layout: "post.njk",
  section: "reviews",
  nav: "reviews",
  eleventyComputed: {
    permalink: data => data.draft ? false : `reviews/${data.page.fileSlug}.html`,
    score: data => {
      const v = (data.critics || []).map(c => Number(c.value)).filter(n => !Number.isNaN(n));
      return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : data.score;
    },
  },
};
