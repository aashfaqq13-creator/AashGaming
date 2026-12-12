// Settings shared by every post in this folder. No need to edit.
export default {
  layout: "post.njk",
  section: "news",
  nav: "news",
  eleventyComputed: {
    permalink: data => data.draft ? false : `news/${data.page.fileSlug}.html`,
  },
};
