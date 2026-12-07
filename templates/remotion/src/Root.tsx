import { Composition } from 'remotion';
import { END, Video } from './Video';
import { Test } from './Test';
// Video = the short (1080x1920, 30 fps). Clean = without captions. Test = a sandbox for one frame's moves.
export const Root = () => <>
  <Composition id="Video" component={Video} durationInFrames={Math.ceil(END * 30)} fps={30} width={1080} height={1920} />
  <Composition id="Clean" component={Video} defaultProps={{ captions: false }} durationInFrames={Math.ceil(END * 30)} fps={30} width={1080} height={1920} />
  <Composition id="Test" component={Test} durationInFrames={240} fps={30} width={1080} height={1920} />
</>;
