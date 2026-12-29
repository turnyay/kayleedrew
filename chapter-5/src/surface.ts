import * as T from "three";
import { bounds, channel, coast, crossings, grid, heights, roads } from "./map";
import { paint, randomStream } from "./render";

function trailMap(extent: number) {
  const pixels = 2048;
  const map = paint(pixels, ctx => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, pixels, pixels);
    ctx.translate(pixels / 2, pixels / 2);
    ctx.scale(pixels / (2 * extent), pixels / (2 * extent));
    ctx.lineCap = ctx.lineJoin = "round";
    roads.forEach(({ points }, i) => {
      ctx.beginPath();
      for (const { x, z } of points) ctx.lineTo(x, z);
      for (const edge of [1, 0]) {
        ctx.lineWidth = (i < 13 ? 5.4 : 3.2) + edge * 1.2;
        ctx.strokeStyle = edge ? "#555" : "#fff";
        ctx.stroke();
      }
    });
  });
  map.colorSpace = T.NoColorSpace;
  map.flipY = false;
  return map;
}

export function surface(group: T.Group) {
  const rng = randomStream(721);
  const grit = paint(512, ctx => {
    ctx.fillStyle = "#dfdece";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 36000; i++) {
      ctx.fillStyle = i % 3 ? "#5a4b312a" : "#fffce980";
      const size = i < 300 ? 8 : 2;
      ctx.fillRect(rng() * 512, rng() * 512, size * rng(), size * rng() * .6);
    }
  }, true);
  const terrain = new T.BufferGeometry();
  const n = grid.length, vertices = n * n + crossings.length * 4;
  const position = new T.BufferAttribute(new Float32Array(vertices * 3), 3);
  const uv = new T.BufferAttribute(new Float32Array(vertices * 2), 2);
  const color = new T.BufferAttribute(new Float32Array(vertices * 3), 3);
  const indices = new Uint32Array(((n - 1) ** 2 + crossings.length) * 6);
  const green = new T.Color("#71954b"), moss = new T.Color("#426b39"), sand = new T.Color("#ffe1a9");
  const tint = new T.Color();
  let index = 0;
  function quad(k: number, stride: number) {
    indices[index++] = k;
    indices[index++] = k + stride;
    indices[index++] = k + 1;
    indices[index++] = k + 1;
    indices[index++] = k + stride;
    indices[index++] = k + stride + 1;
  }
  for (let i = 0; i < n; i++) {
    const x = grid[i], shore = coast(x);
    for (let j = 0; j < n; j++) {
      const z = grid[j], k = j * n + i;
      position.setXYZ(k, x, heights[k], z);
      uv.setXY(k, x / 5, z / 5);
      const patch = .5 + .24 * Math.sin(x * .19 + z * .22) + .25 * Math.cos(z * .6 - x * .11);
      tint.copy(moss).lerp(green, patch).lerp(sand, T.MathUtils.smoothstep(z - shore + patch * 5, -34, -16))
        .multiplyScalar(.84 + rng() * .32);
      color.setXYZ(k, tint.r, tint.g, tint.b);
      if (i + 1 < n && j + 1 < n) quad(k, n);
    }
  }
  // Include the bridge surfaces in the very same mesh used for mouse hits.
  crossings.forEach((z, i) => {
    const start = n * n + i * 4;
    for (let j = 0; j < 4; j++) {
      position.setXYZ(start + j, 70 + (j % 2 ? 1 : -1) * (channel(z) + 8), 2, z + (j < 2 ? -2.4 : 2.4));
      color.setXYZ(start + j, .14, .06, .03);
    }
    quad(start, 2);
  });
  terrain.setAttribute("position", position);
  terrain.setAttribute("color", color);
  terrain.setAttribute("uv", uv);
  terrain.setIndex(new T.BufferAttribute(indices, 1));
  terrain.computeVertexNormals();
  const earth = new T.MeshLambertMaterial({ vertexColors: true, map: grit });
  const near = trailMap(256), far = trailMap(bounds);
  earth.onBeforeCompile = shader => {
    shader.uniforms.nearRoad = { value: near };
    shader.uniforms.farRoad = { value: far };
    shader.fragmentShader = `uniform sampler2D nearRoad, farRoad;\n` + shader.fragmentShader.replace(
      "#include <color_fragment>",
      `vec2 world = vMapUv * 5.;
       float tracks = mix(texture2D(nearRoad, .5 + world / 512.).r,
                          texture2D(farRoad, .5 + world / 4400.).r,
                          smoothstep(210., 255., max(abs(world.x),abs(world.y))));
       vec3 clay = mix(vec3(.49,.245,.118),vec3(.83,.57,.30), tracks);
       diffuseColor.rgb *= mix(vColor.rgb, clay, tracks * .95);`,
    );
  };
  const floor = new T.Mesh(terrain, earth);
  floor.receiveShadow = true;
  // Pointer motion casts a 55 m ray. Test just the grid cells in its XZ
  // footprint, plus the five elevated decks, not every triangle in the park.
  const end = new T.Vector3(), hit = new T.Vector3();
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  floor.raycast = (caster, hits) => {
    const { ray, near, far } = caster;
    if (!Number.isFinite(far)) return T.Mesh.prototype.raycast.call(floor, caster, hits);
    ray.at(far, end);
    const x0 = Math.min(ray.origin.x, end.x), x1 = Math.max(ray.origin.x, end.x);
    const z0 = Math.min(ray.origin.z, end.z), z1 = Math.max(ray.origin.z, end.z);
    function test(offset: number) {
      for (let k = offset; k < offset + 6; k += 3) {
        a.fromBufferAttribute(position, indices[k]);
        b.fromBufferAttribute(position, indices[k + 1]);
        c.fromBufferAttribute(position, indices[k + 2]);
        if (!ray.intersectTriangle(a, b, c, true, hit)) continue;
        const distance = ray.origin.distanceTo(hit);
        if (distance >= near && distance <= far) hits.push({ distance, point: hit.clone(), object: floor });
      }
    }
    let first = 0;
    while (first + 1 < n && grid[first + 1] < z0) first++;
    for (let i = 0; i + 1 < n && grid[i] <= x1; i++) {
      if (grid[i + 1] < x0) continue;
      for (let j = first; j + 1 < n && grid[j] <= z1; j++) test((i * (n - 1) + j) * 6);
    }
    for (let k = (n - 1) ** 2 * 6; k < indices.length; k += 6) test(k);
  };
  group.add(floor);

  const waves = paint(512, ctx => {
    ctx.fillStyle = "#bfcdd4";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3600; i++) {
      const x = rng() * 512, z = rng() * 512;
      ctx.strokeStyle = i % 3 ? "#48848e42" : "#eaffff83";
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.quadraticCurveTo(x + 6, z + 3, x + 6 + rng() * 16, z - 1);
      ctx.stroke();
    }
  }, true);
  waves.repeat.set(375, 375);
  const sea = new T.MeshPhongMaterial({ map: waves, shininess: 55, specular: "#fff8e8" });
  const clock = { value: 0 };
  sea.onBeforeCompile = shader => {
    shader.uniforms.seconds = clock;
    shader.fragmentShader = `uniform float seconds;\n` + shader.fragmentShader.replace(
      "#include <map_fragment>",
      `vec2 p = (vMapUv - vec2(187.5)) * vec2(16.,-16.);
       float shore = 148. + 1420.*p.x*p.x/(p.x*p.x+722500.) + 20.*sin(p.x*.018)
                      + 9.*sin(p.x*.043) + 70.*sin(p.x*.003);
       float surf = p.y-shore + .55*sin(p.x*1.5+seconds) + .25*sin(4.*p.x-seconds);
       vec3 tint = mix(vec3(.044,.56,.48),vec3(.018,.18,.37),smoothstep(4.,90.,surf));
       tint = mix(vec3(.028,.32,.235),tint,smoothstep(-42.,1.,surf));
       float crest = .5+.5*cos(surf*1.15+seconds*1.34);
       float foam = pow(crest, 10.) * (1.-smoothstep(.1,21.,abs(surf)));
       vec3 ripple = texture2D(map,vMapUv+vec2(seconds*.009,-seconds*.021)).rgb;
       ripple += texture2D(map,vMapUv.yx*1.6+vec2(seconds*.025,0.)).rgb;
       diffuseColor.rgb *= mix(tint, vec3(.95), foam*.77)*ripple;`,
    );
  };
  const water = new T.Mesh(new T.PlaneGeometry(6000, 6000), sea);
  water.rotation.x = -Math.PI / 2;
  water.receiveShadow = true;
  group.add(water);
  return { floor, clock };
}
