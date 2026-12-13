// Settings shared by every Buzz post. No need to edit.
export default {
  layout: "post.njk",
  section: "buzz",
  nav: "news",
  eleventyComputed: {
    permalink: data => data.draft ? false : `buzz/${data.page.fileSlug}.html`,
  },
};
