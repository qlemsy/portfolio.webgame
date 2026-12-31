<p align="center">
  <a href="https://qlemsy.github.io/portfolio.webgame/">
    <img src="media/preview.gif" alt="A fluffy dog runs across a giant quilt and types on a laptop by walking on its keys" width="100%">
  </a>
</p>

# Andy's 3D portfolio

A portfolio you can play. You are a small fluffy dog on a giant bed: run over the quilt, find 12 cookies, look inside the project boxes and pick a way to contact me.

**[Play it in your browser](https://qlemsy.github.io/portfolio.webgame/)**

## What you can do

- Collect cookies. Each one writes a line of code on the giant laptop.
- Run on the laptop keys. They press down and type on the screen.
- Open the cardboard boxes. Each one is a project, and my public GitHub repositories show up as new boxes.
- Push the tennis ball, bump the letters, bark.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Run | WASD, arrows or click a spot | Drag |
| Jump | Space | Jump button |
| Open | E or click an object | Tap an object |
| Bark | B or click the dog | Tap the dog |

In a hurry? The menu at the top opens every section without playing.

## How it works

- [Three.js](https://threejs.org) and plain JavaScript modules, with no build step.
- No 3D model files and no sound files: the dog, the quilt and all the objects are generated in code, and the sounds are synthesized in the browser.
- The fur is a stack of thin shells with a strand pattern cut out in a shader.
- The quilt sinks under the paws and ripples when the dog lands.
- Clicking a spot finds a path around the objects with A*.

## Run it locally

```bash
git clone https://github.com/qlemsy/portfolio.webgame.git
cd portfolio.webgame
python -m http.server 8000
```

Then open http://localhost:8000. Text, links and projects are in `config.js`.

## Contact

Need a website, an app or a small tool? Message me on Telegram: **[@andybtl](https://t.me/andybtl)**

[Email](mailto:batalandrij@gmail.com) | [X](https://x.com/Batyalaan) | [Bluesky](https://bsky.app/profile/batalandrij.bsky.social) | [Reddit](https://www.reddit.com/user/AndyBtl)

Third-party licenses: Three.js (MIT) in `lib/`, the Unbounded and Onest fonts in `fonts/`.
