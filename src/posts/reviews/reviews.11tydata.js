// Settings shared by every post in this folder. No need to edit.
export default {
  layout: "post.njk",
  section: "reviews",
  nav: "reviews",
  eleventyComputed: {
    permalink: data => data.draft ? false : `reviews/${data.page.fileSlug}.html`,
  },
};
