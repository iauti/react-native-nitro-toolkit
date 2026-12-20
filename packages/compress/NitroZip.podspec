require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "NitroZip"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]

  s.platforms    = { :ios => min_ios_version_supported, :visionos => 1.0 }
  s.source       = { :git => "https://github.com/iauti/react-native-nitro-toolkit.git", :tag => "#{package["name"]}@#{s.version}" }

  s.source_files = [
    # Implementation (C++ objects)
    "cpp/**/*.{hpp,cpp}",
  ]

  s.library = 'z'

  load 'nitrogen/generated/ios/NitroZip+autolinking.rb'
  add_nitrogen_files(s)

  s.dependency 'React-jsi'
  s.dependency 'React-callinvoker'
  install_modules_dependencies(s)
end
